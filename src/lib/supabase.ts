import { createClient } from '@supabase/supabase-js';
import { validateSupabaseConfig, getSupabaseConfigFromEnv } from '../utils/supabase-config-validator';

const supabaseConfig = getSupabaseConfigFromEnv();
const validation = validateSupabaseConfig(supabaseConfig);

// Export any config error so the app can show a helpful setup screen
export const supabaseConfigError: string | null = validation.isValid
  ? null
  : `${validation.errors.join('. ')}. Create a .env file — see .env.example for the required variables.`;

if (import.meta.env.DEV) {
  if (supabaseConfigError) {
    console.error('[Supabase] Config error:', supabaseConfigError);
  } else {
    console.log('[Supabase] Config OK:', supabaseConfig.url);
  }
}

if (validation.warnings.length > 0) {
  console.warn('[Supabase] Config warnings:', validation.warnings);
}

// Always create the client — if config is invalid, requests will fail gracefully
// with connection errors caught by the auth layer, rather than crashing the module
export const supabase = createClient(
  supabaseConfig.url || 'https://placeholder.supabase.co',
  supabaseConfig.anonKey || 'placeholder-key'
);

// ─── Types matching the production schema (001_schema.sql) ────────────────────

export interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name?: string;
  phone?: string;
  date_of_birth?: string;
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say';

  // Address
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country: string;

  // Financial identity
  pan_number?: string;
  aadhaar_last4?: string;          // last 4 digits only — never store full Aadhaar
  bank_account_number?: string;
  bank_ifsc_code?: string;
  bank_name?: string;

  // Employment
  employment_status?: string;
  annual_income?: number;

  // Investment profile
  investment_experience?: string;
  investment_objective?: string;
  risk_profile?: 'Conservative' | 'Moderate' | 'Aggressive';
  risk_score?: number;
  risk_profile_assigned_at?: string;

  // KYC
  kyc_status: 'not_started' | 'pending' | 'under_review' | 'approved' | 'rejected';
  kyc_submitted_at?: string;
  kyc_approved_at?: string;
  kyc_rejection_reason?: string;

  // Account
  account_status: 'active' | 'suspended' | 'closed';

  // Onboarding
  onboarding_completed: boolean;
  onboarding_completed_at?: string;
  onboarding_completion_percentage: number;
  last_active_step: number;

  // Growth
  referral_code?: string;
  referred_by_code?: string;

  last_login_at?: string;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_data?: Record<string, unknown>;
  new_data?: Record<string, unknown>;
  changed_by?: string;
  ip_address?: string;
  created_at: string;
}

export interface UserConsent {
  id: string;
  user_id: string;
  consent_type: string;
  consent_version: string;
  consented: boolean;
  consented_at?: string;
  ip_address?: string;
  created_at: string;
  updated_at: string;
}

export interface OnboardingStep {
  id: string;
  step_number: number;
  step_name: string;
  step_description?: string;
  is_required: boolean;
  is_active: boolean;
  created_at: string;
}

export interface OnboardingProgress {
  id: string;
  user_id: string;
  step_id: string;
  completed: boolean;
  completed_at?: string;
  data?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  category: 'onboarding' | 'investment' | 'kyc' | 'account' | 'system' | 'marketing';
  action_url?: string;
  read: boolean;
  read_at?: string;
  created_at: string;
}

export interface RiskQuestion {
  id: string;
  question_text: string;
  question_type: 'single_choice' | 'multiple_choice' | 'scale';
  category: 'knowledge' | 'experience' | 'attitude' | 'capacity';
  is_active: boolean;
  order_sequence: number;
  created_at: string;
}

export interface RiskOption {
  id: string;
  question_id: string;
  option_text: string;
  score: number;
  created_at: string;
}

export interface RiskResponse {
  id: string;
  user_id: string;
  question_id: string;
  option_ids: string[];
  score: number;
  created_at: string;
  updated_at: string;
}

export type GoalType =
  | 'retirement'
  | 'child_education'
  | 'house'
  | 'vehicle'
  | 'wedding'
  | 'emergency'
  | 'vacation'
  | 'wealth_creation'
  | 'other';

export interface InvestmentGoal {
  id: string;
  user_id: string;
  goal_name: string;
  goal_type: GoalType;
  target_amount: number;
  target_date: string;
  monthly_contribution?: number;
  current_savings: number;
  expected_return_rate: number;
  goal_status: 'active' | 'completed' | 'paused' | 'cancelled';
  sip_started: boolean;
  created_at: string;
  updated_at: string;
}

export interface MutualFund {
  id: string;
  isin_code?: string;
  scheme_name: string;
  fund_house: string;
  category: 'equity' | 'debt' | 'hybrid' | 'elss' | 'liquid' | 'index' | 'international';
  sub_category?: string;
  risk_level: 'very_low' | 'low' | 'moderate' | 'high' | 'very_high';
  expected_return?: number;
  current_nav?: number;
  nav_updated_at?: string;
  min_investment: number;
  min_sip_amount: number;
  exit_load_percent?: number;
  expense_ratio?: number;
  aum?: number;
  star_rating?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FundAllocation {
  id: string;
  user_id: string;
  goal_id: string;
  fund_id: string;
  allocation_percentage: number;
  monthly_sip_amount?: number;
  created_at: string;
  updated_at: string;
}

export interface KycDocument {
  id: string;
  user_id: string;
  document_type: 'pan' | 'aadhaar_front' | 'aadhaar_back' | 'bank_statement' | 'photo' | 'signature';
  file_name: string;
  storage_path: string;          // Supabase Storage path — use createSignedUrl() to display
  file_size?: number;
  mime_type?: string;
  verification_status: 'pending' | 'under_review' | 'approved' | 'rejected';
  rejection_reason?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface OtpVerification {
  id: string;
  user_id: string;
  phone?: string;
  email?: string;
  otp_hash: string;  // SHA-256 hash — never the plain code
  otp_type: 'phone' | 'email';
  expires_at: string;
  attempts: number;
  is_verified: boolean;
  verified_at?: string;
  created_at: string;
}