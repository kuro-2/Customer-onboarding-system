/**
 * send-otp Edge Function
 *
 * Generates a 6-digit OTP, stores its SHA-256 hash in otp_verifications,
 * and delivers it to the user via MSG91 (SMS) or Resend (email).
 *
 * Required Supabase secrets (set with: supabase secrets set KEY=value):
 *   MSG91_AUTH_KEY          — MSG91 API key (SMS for India)
 *   MSG91_OTP_TEMPLATE_ID   — MSG91 approved OTP template ID
 *   RESEND_API_KEY          — Resend API key (transactional email)
 *   FROM_EMAIL              — Verified sender address on Resend
 *
 * If secrets are absent the OTP is logged to console (dev-only behaviour).
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function generateOtp(): string {
  // Cryptographically random 6-digit code
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return String(100000 + (array[0] % 900000));
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sendSms(phone: string, otp: string): Promise<boolean> {
  const authKey = Deno.env.get('MSG91_AUTH_KEY');
  const templateId = Deno.env.get('MSG91_OTP_TEMPLATE_ID');

  if (!authKey || !templateId) {
    console.log(`[DEV] SMS OTP for ${phone}: ${otp}`);
    return true;
  }

  // Normalise to 91XXXXXXXXXX format
  const mobile = phone.replace(/^\+?91/, '').replace(/\D/g, '');
  const fullNumber = `91${mobile}`;

  const res = await fetch('https://api.msg91.com/api/v5/otp', {
    method: 'POST',
    headers: { authkey: authKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ template_id: templateId, mobile: fullNumber, otp }),
  });

  const json = await res.json();
  if (json.type !== 'success') {
    console.error('MSG91 error:', json);
    return false;
  }
  return true;
}

async function sendEmail(email: string, otp: string): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('FROM_EMAIL') ?? 'noreply@example.com';
  const appName = Deno.env.get('APP_NAME') ?? 'Investment Platform';

  if (!apiKey) {
    console.log(`[DEV] Email OTP for ${email}: ${otp}`);
    return true;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `${otp} — Your ${appName} verification code`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#f9fafb;border-radius:12px">
          <h2 style="color:#1d4ed8;margin:0 0 8px">Verify your identity</h2>
          <p style="color:#374151;margin:0 0 24px">Use the code below to complete your verification.</p>
          <div style="background:#fff;border:2px solid #dbeafe;border-radius:8px;padding:24px;text-align:center;margin:0 0 24px">
            <span style="font-size:36px;font-weight:700;letter-spacing:12px;color:#1d4ed8">${otp}</span>
          </div>
          <p style="color:#6b7280;font-size:13px;margin:0">
            This code expires in <strong>10 minutes</strong>. Never share it with anyone.<br>
            If you did not request this, please ignore this email.
          </p>
        </div>`,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error('Resend error:', err);
    return false;
  }
  return true;
}

// ── Handler ───────────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });

  try {
    // ── Auth ──────────────────────────────────────────────────────────────────
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    if (!token) return json({ error: 'Unauthorized' }, 401);

    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error: authErr } = await sb.auth.getUser(token);
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401);

    // ── Validate input ────────────────────────────────────────────────────────
    const body = await req.json() as { type?: string; phone?: string; email?: string };
    const { type, phone, email } = body;

    if (type !== 'phone' && type !== 'email')
      return json({ error: 'type must be "phone" or "email"' }, 400);
    if (type === 'phone' && !phone)
      return json({ error: 'phone is required for phone OTP' }, 400);
    if (type === 'email' && !email)
      return json({ error: 'email is required for email OTP' }, 400);

    // ── Rate limit: max 3 requests per 10 minutes ─────────────────────────────
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await sb
      .from('otp_verifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('otp_type', type)
      .gte('created_at', since);

    if ((count ?? 0) >= 3)
      return json({ error: 'Too many OTP requests. Please wait 10 minutes before trying again.' }, 429);

    // ── Generate, hash, store ─────────────────────────────────────────────────
    const otp = generateOtp();
    const otpHash = await sha256(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: insertErr } = await sb.from('otp_verifications').insert({
      user_id: user.id,
      phone: type === 'phone' ? phone : null,
      email: type === 'email' ? email : null,
      otp_hash: otpHash,
      otp_type: type,
      expires_at: expiresAt,
      attempts: 0,
      is_verified: false,
    });

    if (insertErr) throw insertErr;

    // ── Deliver ───────────────────────────────────────────────────────────────
    const delivered =
      type === 'phone' ? await sendSms(phone!, otp) : await sendEmail(email!, otp);

    if (!delivered) throw new Error(`Failed to deliver OTP via ${type}`);

    return json({ success: true, message: `OTP sent to your ${type}` });
  } catch (err) {
    console.error('send-otp:', err);
    return json({ error: 'Internal server error', details: (err as Error).message }, 500);
  }
});
