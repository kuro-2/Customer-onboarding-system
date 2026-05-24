/**
 * verify-otp Edge Function
 *
 * Validates a 6-digit OTP against the SHA-256 hash stored in otp_verifications.
 * Locks out after 5 failed attempts. Returns success/failure with attempts remaining.
 *
 * No external secrets required — uses SUPABASE_SERVICE_ROLE_KEY (auto-set).
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_ATTEMPTS = 5;

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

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
    const { otp, type } = await req.json() as { otp?: string; type?: string };

    if (!otp || otp.length !== 6 || !/^\d{6}$/.test(otp))
      return json({ error: 'OTP must be a 6-digit number' }, 400);
    if (type !== 'phone' && type !== 'email')
      return json({ error: 'type must be "phone" or "email"' }, 400);

    // ── Fetch the latest valid OTP record ─────────────────────────────────────
    const { data: record, error: fetchErr } = await sb
      .from('otp_verifications')
      .select('id, otp_hash, attempts, expires_at')
      .eq('user_id', user.id)
      .eq('otp_type', type)
      .eq('is_verified', false)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!record) return json({ error: 'No valid OTP found. Please request a new one.' }, 400);

    // ── Check attempt limit ───────────────────────────────────────────────────
    if (record.attempts >= MAX_ATTEMPTS) {
      return json({
        error: 'Too many failed attempts. Please request a new OTP.',
        locked: true,
      }, 429);
    }

    // ── Compare hashes ────────────────────────────────────────────────────────
    const inputHash = await sha256(otp);
    const isMatch = inputHash === record.otp_hash;

    if (!isMatch) {
      // Increment attempt counter
      await sb
        .from('otp_verifications')
        .update({ attempts: record.attempts + 1 })
        .eq('id', record.id);

      const remaining = MAX_ATTEMPTS - record.attempts - 1;
      return json({
        success: false,
        error: remaining > 0
          ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Incorrect OTP. No attempts remaining — please request a new OTP.',
        attemptsRemaining: remaining,
      }, 400);
    }

    // ── Mark as verified ──────────────────────────────────────────────────────
    await sb
      .from('otp_verifications')
      .update({ is_verified: true, verified_at: new Date().toISOString() })
      .eq('id', record.id);

    return json({ success: true, message: 'OTP verified successfully' });
  } catch (err) {
    console.error('verify-otp:', err);
    return json({ error: 'Internal server error', details: (err as Error).message }, 500);
  }
});
