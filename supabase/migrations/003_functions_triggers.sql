-- ============================================================
-- MIGRATION 003 — Functions, Triggers & Indexes
-- Run THIRD in Supabase SQL Editor
-- ============================================================


-- ============================================================
-- 1. AUTO-CREATE PROFILE ON SIGNUP
-- Fires the instant a row is added to auth.users.
-- full_name is taken from user metadata passed during signUp().
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();


-- ============================================================
-- 2. AUTO-UPDATE updated_at
-- Attach to every mutable table so updated_at is always accurate.
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at         BEFORE UPDATE ON profiles          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_kyc_docs_updated_at         BEFORE UPDATE ON kyc_documents     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_progress_updated_at         BEFORE UPDATE ON onboarding_progress FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_goals_updated_at            BEFORE UPDATE ON investment_goals   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_funds_updated_at            BEFORE UPDATE ON mutual_funds       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_allocations_updated_at      BEFORE UPDATE ON fund_allocations   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_consents_updated_at         BEFORE UPDATE ON user_consents      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_risk_responses_updated_at   BEFORE UPDATE ON risk_responses     FOR EACH ROW EXECUTE FUNCTION set_updated_at();


-- ============================================================
-- 3. ONBOARDING COMPLETION AUTO-CALC
-- Recalculates completion % and sets onboarding_completed
-- whenever a progress row is inserted or updated.
-- ============================================================
CREATE OR REPLACE FUNCTION calculate_onboarding_completion(p_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total     integer;
  v_completed integer;
  v_pct       integer;
BEGIN
  SELECT COUNT(*) INTO v_total
  FROM onboarding_steps
  WHERE is_required = true AND is_active = true;

  SELECT COUNT(*) INTO v_completed
  FROM onboarding_progress op
  JOIN onboarding_steps os ON op.step_id = os.id
  WHERE op.user_id       = p_user_id
    AND op.completed     = true
    AND os.is_required   = true
    AND os.is_active     = true;

  v_pct := CASE WHEN v_total = 0 THEN 0 ELSE (v_completed * 100) / v_total END;

  UPDATE profiles
  SET
    onboarding_completion_percentage = v_pct,
    onboarding_completed             = (v_pct = 100),
    onboarding_completed_at          = CASE
                                         WHEN v_pct = 100 AND NOT onboarding_completed THEN now()
                                         ELSE onboarding_completed_at
                                       END,
    updated_at = now()
  WHERE user_id = p_user_id;

  RETURN v_pct;
END;
$$;

CREATE OR REPLACE FUNCTION trigger_completion_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM calculate_onboarding_completion(NEW.user_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS onboarding_progress_updated ON onboarding_progress;
CREATE TRIGGER onboarding_progress_updated
  AFTER INSERT OR UPDATE ON onboarding_progress
  FOR EACH ROW EXECUTE FUNCTION trigger_completion_update();


-- ============================================================
-- 4. KYC STATUS SYNC
-- When ALL kyc_documents for a user reach 'approved' status,
-- automatically promote the user's kyc_status to 'approved'.
-- When ANY document is submitted (pending→under_review after admin
-- action), the profile kyc_status moves to 'under_review'.
-- This trigger fires on kyc_documents updates.
-- ============================================================
CREATE OR REPLACE FUNCTION sync_kyc_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_pending  integer;
  v_rejected integer;
  v_approved integer;
  v_total    integer;
BEGIN
  SELECT
    COUNT(*) FILTER (WHERE verification_status = 'pending'),
    COUNT(*) FILTER (WHERE verification_status = 'rejected'),
    COUNT(*) FILTER (WHERE verification_status = 'approved'),
    COUNT(*)
  INTO v_pending, v_rejected, v_approved, v_total
  FROM kyc_documents
  WHERE user_id = NEW.user_id;

  IF v_rejected > 0 THEN
    UPDATE profiles
    SET kyc_status = 'rejected', updated_at = now()
    WHERE user_id = NEW.user_id;
  ELSIF v_approved = v_total AND v_total > 0 THEN
    UPDATE profiles
    SET kyc_status = 'approved', kyc_approved_at = now(), updated_at = now()
    WHERE user_id = NEW.user_id;
  ELSIF v_pending < v_total THEN
    -- Some docs are under_review
    UPDATE profiles
    SET kyc_status = 'under_review', updated_at = now()
    WHERE user_id = NEW.user_id;
  ELSE
    -- All docs submitted — move to pending review
    UPDATE profiles
    SET kyc_status = 'pending', kyc_submitted_at = COALESCE(kyc_submitted_at, now()), updated_at = now()
    WHERE user_id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS kyc_status_sync ON kyc_documents;
CREATE TRIGGER kyc_status_sync
  AFTER INSERT OR UPDATE OF verification_status ON kyc_documents
  FOR EACH ROW EXECUTE FUNCTION sync_kyc_status();


-- ============================================================
-- 5. HELPER: update_last_login
-- Call this from the app after a successful sign-in.
-- e.g. supabase.rpc('update_last_login', { p_user_id: user.id })
-- ============================================================
CREATE OR REPLACE FUNCTION update_last_login(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE profiles
  SET last_login_at = now(), updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;


-- ============================================================
-- 6. INDEXES — critical for production query performance
-- ============================================================

-- profiles — frequent lookups
CREATE INDEX idx_profiles_user_id          ON profiles (user_id);
CREATE INDEX idx_profiles_kyc_status       ON profiles (kyc_status);
CREATE INDEX idx_profiles_onboarding       ON profiles (onboarding_completed, onboarding_completion_percentage);
CREATE INDEX idx_profiles_pan              ON profiles (pan_number) WHERE pan_number IS NOT NULL;
CREATE INDEX idx_profiles_referral_code    ON profiles (referral_code) WHERE referral_code IS NOT NULL;

-- kyc_documents
CREATE INDEX idx_kyc_docs_user_id          ON kyc_documents (user_id);
CREATE INDEX idx_kyc_docs_status           ON kyc_documents (verification_status);

-- otp_verifications — queried by user+type+expiry on every OTP check
CREATE INDEX idx_otp_lookup                ON otp_verifications (user_id, otp_type, is_verified, expires_at);

-- onboarding_progress
CREATE INDEX idx_progress_user_id          ON onboarding_progress (user_id);

-- notifications — inbox query (unread first, newest first)
CREATE INDEX idx_notifications_inbox       ON notifications (user_id, read, created_at DESC);

-- risk_responses
CREATE INDEX idx_risk_responses_user       ON risk_responses (user_id);

-- investment_goals
CREATE INDEX idx_goals_user_id             ON investment_goals (user_id, goal_status);

-- fund_allocations
CREATE INDEX idx_allocations_user_goal     ON fund_allocations (user_id, goal_id);

-- mutual_funds — filtered by category + risk for recommendations
CREATE INDEX idx_funds_category_risk       ON mutual_funds (category, risk_level, is_active);

-- audit_logs — support compliance queries
CREATE INDEX idx_audit_table_record        ON audit_logs (table_name, record_id);
CREATE INDEX idx_audit_changed_by          ON audit_logs (changed_by, created_at DESC);

-- user_consents
CREATE INDEX idx_consents_user             ON user_consents (user_id, consent_type);
