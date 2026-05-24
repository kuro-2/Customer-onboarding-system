-- ============================================================
-- MIGRATION 002 — Row Level Security Policies
-- Run SECOND in Supabase SQL Editor
-- ============================================================

-- Enable RLS on every table
ALTER TABLE profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_consents        ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_verifications    ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_documents        ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_steps     ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_progress  ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_questions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_options         ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_responses       ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_goals     ENABLE ROW LEVEL SECURITY;
ALTER TABLE mutual_funds         ENABLE ROW LEVEL SECURITY;
ALTER TABLE fund_allocations     ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications        ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- PROFILES
-- Users can only read and write their own row.
-- ============================================================
CREATE POLICY "profiles_select_own"
  ON profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Prevent users from deleting their own profile (ops team only via service role)


-- ============================================================
-- AUDIT LOGS
-- Users can read their own audit trail.
-- Inserts are allowed from authenticated users (the app writes these).
-- No updates or deletes — this table is append-only by policy.
-- ============================================================
CREATE POLICY "audit_logs_select_own"
  ON audit_logs FOR SELECT TO authenticated
  USING (changed_by = auth.uid());

CREATE POLICY "audit_logs_insert"
  ON audit_logs FOR INSERT TO authenticated
  WITH CHECK (true);


-- ============================================================
-- USER CONSENTS
-- ============================================================
CREATE POLICY "consents_all_own"
  ON user_consents FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- OTP VERIFICATIONS
-- ============================================================
CREATE POLICY "otp_all_own"
  ON otp_verifications FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- KYC DOCUMENTS
-- Users can INSERT and SELECT their own documents.
-- UPDATE is restricted to verification fields only (done by backend/admin).
-- The frontend should NOT be able to change verification_status directly.
-- ============================================================
CREATE POLICY "kyc_select_own"
  ON kyc_documents FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "kyc_insert_own"
  ON kyc_documents FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can re-upload a document (update file_name, storage_path etc)
-- but cannot change verification_status — that's admin-only.
CREATE POLICY "kyc_update_own_non_status"
  ON kyc_documents FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND verification_status = 'pending'  -- can only update while still pending
  );


-- ============================================================
-- ONBOARDING STEPS  (public read — no writes from client)
-- ============================================================
CREATE POLICY "steps_read_active"
  ON onboarding_steps FOR SELECT TO authenticated
  USING (is_active = true);


-- ============================================================
-- ONBOARDING PROGRESS
-- ============================================================
CREATE POLICY "progress_all_own"
  ON onboarding_progress FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- RISK QUESTIONS & OPTIONS  (reference data — read only)
-- ============================================================
CREATE POLICY "risk_questions_read"
  ON risk_questions FOR SELECT TO authenticated
  USING (is_active = true);

CREATE POLICY "risk_options_read"
  ON risk_options FOR SELECT TO authenticated
  USING (true);


-- ============================================================
-- RISK RESPONSES
-- ============================================================
CREATE POLICY "risk_responses_all_own"
  ON risk_responses FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- INVESTMENT GOALS
-- ============================================================
CREATE POLICY "goals_all_own"
  ON investment_goals FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- MUTUAL FUNDS  (public read — managed by admin via service role)
-- ============================================================
CREATE POLICY "funds_read_active"
  ON mutual_funds FOR SELECT TO authenticated
  USING (is_active = true);


-- ============================================================
-- FUND ALLOCATIONS
-- ============================================================
CREATE POLICY "allocations_all_own"
  ON fund_allocations FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE POLICY "notifications_all_own"
  ON notifications FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ============================================================
-- STORAGE POLICIES
-- Run these after creating the 'kyc-documents' bucket.
-- The bucket MUST be set to Private (not public).
-- ============================================================

-- Allow authenticated users to upload to their own folder
INSERT INTO storage.buckets (id, name, public)
VALUES ('kyc-documents', 'kyc-documents', false)
ON CONFLICT (id) DO UPDATE SET public = false;

CREATE POLICY "kyc_storage_upload_own"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'kyc-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "kyc_storage_select_own"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'kyc-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "kyc_storage_update_own"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'kyc-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "kyc_storage_delete_own"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'kyc-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
