-- ============================================================
-- MIGRATION 001 — Production Schema
-- Indian Investment Onboarding Platform
-- Run FIRST in Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- ============================================================

-- Drop all old tables to start clean
DROP TABLE IF EXISTS fund_allocations       CASCADE;
DROP TABLE IF EXISTS mutual_funds           CASCADE;
DROP TABLE IF EXISTS investment_goals       CASCADE;
DROP TABLE IF EXISTS risk_responses         CASCADE;
DROP TABLE IF EXISTS risk_options           CASCADE;
DROP TABLE IF EXISTS risk_questions         CASCADE;
DROP TABLE IF EXISTS otp_verifications      CASCADE;
DROP TABLE IF EXISTS kyc_documents          CASCADE;
DROP TABLE IF EXISTS notifications          CASCADE;
DROP TABLE IF EXISTS onboarding_progress    CASCADE;
DROP TABLE IF EXISTS onboarding_steps       CASCADE;
DROP TABLE IF EXISTS user_consents          CASCADE;
DROP TABLE IF EXISTS audit_logs             CASCADE;
DROP TABLE IF EXISTS profiles               CASCADE;


-- ============================================================
-- PROFILES
-- Central user record for the investment platform.
-- Sensitive fields (Aadhaar) stored as last-4 only per UIDAI rules.
-- ============================================================
CREATE TABLE profiles (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email           text        NOT NULL,

  -- Personal information
  full_name       text,
  phone           text,
  date_of_birth   date,
  gender          text        CHECK (gender IN ('male', 'female', 'other', 'prefer_not_to_say')),

  -- Address
  address_line1   text,
  address_line2   text,
  city            text,
  state           text,
  pincode         text        CHECK (pincode IS NULL OR pincode ~ '^\d{6}$'),
  country         text        NOT NULL DEFAULT 'India',

  -- Financial identity
  -- PAN: AAAAA0000A format. Stored as-is (required for SEBI compliance).
  pan_number      text        CHECK (pan_number IS NULL OR pan_number ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  -- Aadhaar: store ONLY last 4 digits. Full number must NEVER be persisted (UIDAI circular).
  aadhaar_last4   text        CHECK (aadhaar_last4 IS NULL OR aadhaar_last4 ~ '^\d{4}$'),
  bank_account_number text,
  bank_ifsc_code  text        CHECK (bank_ifsc_code IS NULL OR bank_ifsc_code ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name       text,

  -- Employment & income
  employment_status text,
  annual_income   numeric     CHECK (annual_income IS NULL OR annual_income >= 0),

  -- Investment profile
  investment_experience  text,
  investment_objective   text,
  risk_profile           text   CHECK (risk_profile IN ('Conservative', 'Moderate', 'Aggressive')),
  risk_score             integer CHECK (risk_score IS NULL OR (risk_score >= 0 AND risk_score <= 100)),
  risk_profile_assigned_at timestamptz,

  -- KYC workflow status
  kyc_status      text        NOT NULL DEFAULT 'not_started'
                  CHECK (kyc_status IN ('not_started', 'pending', 'under_review', 'approved', 'rejected')),
  kyc_submitted_at    timestamptz,
  kyc_approved_at     timestamptz,
  kyc_rejection_reason text,

  -- Account lifecycle
  account_status  text        NOT NULL DEFAULT 'active'
                  CHECK (account_status IN ('active', 'suspended', 'closed')),

  -- Onboarding progress
  onboarding_completed            boolean   NOT NULL DEFAULT false,
  onboarding_completed_at         timestamptz,
  onboarding_completion_percentage integer  NOT NULL DEFAULT 0
                  CHECK (onboarding_completion_percentage >= 0 AND onboarding_completion_percentage <= 100),
  last_active_step integer       NOT NULL DEFAULT 1,

  -- Referral / growth
  referral_code   text        UNIQUE DEFAULT upper(substring(gen_random_uuid()::text, 1, 8)),
  referred_by_code text,

  -- Metadata
  last_login_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  UNIQUE (user_id)
);


-- ============================================================
-- AUDIT LOGS
-- Append-only log of all data changes. Required for SEBI/RBI
-- regulated fintech platforms. Never delete rows from this table.
-- ============================================================
CREATE TABLE audit_logs (
  id          uuid      PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name  text      NOT NULL,
  record_id   uuid      NOT NULL,
  action      text      NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  old_data    jsonb,
  new_data    jsonb,
  changed_by  uuid      REFERENCES auth.users(id) ON DELETE SET NULL,
  ip_address  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- USER CONSENTS
-- Every regulated consent (T&C, privacy, risk disclosure, FATCA)
-- must be stored with timestamp and IP. SEBI requirement.
-- ============================================================
CREATE TABLE user_consents (
  id              uuid      PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid      NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_type    text      NOT NULL,   -- e.g. 'terms_of_service', 'privacy_policy', 'risk_disclosure', 'fatca_declaration'
  consent_version text      NOT NULL,   -- e.g. 'v1.0' — bump when document changes
  consented       boolean   NOT NULL DEFAULT false,
  consented_at    timestamptz,
  ip_address      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, consent_type)
);


-- ============================================================
-- OTP VERIFICATIONS
-- NOTE: otp_code is stored in plaintext here for the initial
-- dev build. Before going fully live, move OTP generation +
-- validation to a Supabase Edge Function and store a bcrypt hash.
-- ============================================================
CREATE TABLE otp_verifications (
  id          uuid      PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid      NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phone       text,
  email       text,
  otp_hash    text      NOT NULL,   -- SHA-256 hash of the OTP — plain code is never persisted
  otp_type    text      NOT NULL    CHECK (otp_type IN ('phone', 'email')),
  expires_at  timestamptz NOT NULL,
  attempts    integer   NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  is_verified boolean   NOT NULL DEFAULT false,
  verified_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- KYC DOCUMENTS
-- storage_path is the Supabase Storage object path inside the
-- 'kyc-documents' bucket (which MUST be set to PRIVATE).
-- Never store public URLs — always generate signed URLs server-side.
-- ============================================================
CREATE TABLE kyc_documents (
  id                  uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_type       text    NOT NULL
                      CHECK (document_type IN ('pan', 'aadhaar_front', 'aadhaar_back', 'bank_statement', 'photo', 'signature')),
  file_name           text    NOT NULL,
  storage_path        text    NOT NULL,   -- e.g. '<user_id>/pan_1234567890.pdf'
  file_size           integer CHECK (file_size IS NULL OR file_size > 0),
  mime_type           text,

  -- KYC review workflow
  verification_status text    NOT NULL DEFAULT 'pending'
                      CHECK (verification_status IN ('pending', 'under_review', 'approved', 'rejected')),
  rejection_reason    text,
  reviewed_by         uuid,   -- admin user_id (populated by backend / Edge Function)
  reviewed_at         timestamptz,

  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),

  UNIQUE (user_id, document_type)
);


-- ============================================================
-- ONBOARDING STEPS  (reference / config table)
-- ============================================================
CREATE TABLE onboarding_steps (
  id               uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  step_number      integer NOT NULL UNIQUE,
  step_name        text    NOT NULL,
  step_description text,
  is_required      boolean NOT NULL DEFAULT true,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- ONBOARDING PROGRESS
-- ============================================================
CREATE TABLE onboarding_progress (
  id           uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  step_id      uuid    NOT NULL REFERENCES onboarding_steps(id) ON DELETE CASCADE,
  completed    boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  data         jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, step_id)
);


-- ============================================================
-- RISK PROFILING
-- ============================================================
CREATE TABLE risk_questions (
  id             uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  question_text  text    NOT NULL,
  question_type  text    NOT NULL CHECK (question_type IN ('single_choice', 'multiple_choice', 'scale')),
  category       text    CHECK (category IN ('knowledge', 'experience', 'attitude', 'capacity')),
  is_active      boolean NOT NULL DEFAULT true,
  order_sequence integer NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE risk_options (
  id           uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id  uuid    NOT NULL REFERENCES risk_questions(id) ON DELETE CASCADE,
  option_text  text    NOT NULL,
  score        integer NOT NULL CHECK (score >= 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE risk_responses (
  id          uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid    NOT NULL REFERENCES risk_questions(id) ON DELETE CASCADE,
  option_ids  uuid[]  NOT NULL,
  score       integer NOT NULL CHECK (score >= 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);


-- ============================================================
-- INVESTMENT GOALS
-- ============================================================
CREATE TABLE investment_goals (
  id                   uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_name            text    NOT NULL,
  goal_type            text    CHECK (goal_type IN (
                         'retirement', 'child_education', 'house', 'vehicle',
                         'wedding', 'emergency', 'vacation', 'wealth_creation', 'other'
                       )),
  target_amount        numeric NOT NULL CHECK (target_amount > 0),
  target_date          date    NOT NULL,
  monthly_contribution numeric CHECK (monthly_contribution IS NULL OR monthly_contribution >= 0),
  current_savings      numeric NOT NULL DEFAULT 0 CHECK (current_savings >= 0),
  expected_return_rate numeric NOT NULL DEFAULT 12.0 CHECK (expected_return_rate > 0),
  goal_status          text    NOT NULL DEFAULT 'active'
                       CHECK (goal_status IN ('active', 'completed', 'paused', 'cancelled')),
  sip_started          boolean NOT NULL DEFAULT false,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- MUTUAL FUNDS  (master data — refresh periodically from AMFI API)
-- ============================================================
CREATE TABLE mutual_funds (
  id               uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  isin_code        text    UNIQUE,          -- AMFI ISIN for live NAV integration
  scheme_name      text    NOT NULL,
  fund_house       text    NOT NULL,
  category         text    NOT NULL
                   CHECK (category IN ('equity', 'debt', 'hybrid', 'elss', 'liquid', 'index', 'international')),
  sub_category     text,
  risk_level       text    CHECK (risk_level IN ('very_low', 'low', 'moderate', 'high', 'very_high')),
  expected_return  numeric CHECK (expected_return IS NULL OR expected_return >= 0),
  current_nav      numeric CHECK (current_nav IS NULL OR current_nav >= 0),
  nav_updated_at   timestamptz,
  min_investment   numeric NOT NULL DEFAULT 500  CHECK (min_investment >= 0),
  min_sip_amount   numeric NOT NULL DEFAULT 500  CHECK (min_sip_amount >= 0),
  exit_load_percent numeric DEFAULT 0,
  expense_ratio    numeric,
  aum              numeric,                -- Assets under management in crores
  star_rating      integer CHECK (star_rating IS NULL OR (star_rating >= 1 AND star_rating <= 5)),
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- FUND ALLOCATIONS
-- ============================================================
CREATE TABLE fund_allocations (
  id                    uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id               uuid    NOT NULL REFERENCES investment_goals(id) ON DELETE CASCADE,
  fund_id               uuid    NOT NULL REFERENCES mutual_funds(id) ON DELETE RESTRICT,
  allocation_percentage numeric NOT NULL CHECK (allocation_percentage > 0 AND allocation_percentage <= 100),
  monthly_sip_amount    numeric CHECK (monthly_sip_amount IS NULL OR monthly_sip_amount >= 0),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (goal_id, fund_id)
);


-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE notifications (
  id         uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      text    NOT NULL,
  message    text    NOT NULL,
  type       text    NOT NULL DEFAULT 'info'
             CHECK (type IN ('info', 'success', 'warning', 'error')),
  category   text    NOT NULL DEFAULT 'system'
             CHECK (category IN ('onboarding', 'investment', 'kyc', 'account', 'system', 'marketing')),
  action_url text,   -- optional deep-link
  read       boolean NOT NULL DEFAULT false,
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
