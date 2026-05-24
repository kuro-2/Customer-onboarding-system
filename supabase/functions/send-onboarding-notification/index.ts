/**
 * send-onboarding-notification Edge Function
 *
 * Creates an in-app notification row and, when RESEND_API_KEY is set,
 * also dispatches a transactional email for key onboarding events.
 *
 * Required Supabase secrets (optional — falls back to in-app only):
 *   RESEND_API_KEY   — Resend API key
 *   FROM_EMAIL       — Verified sender address on Resend
 *   APP_NAME         — Platform name shown in emails
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type NotificationType = 'welcome' | 'step_completed' | 'kyc_submitted' | 'onboarding_completed';

interface NotificationRequest {
  userId: string;
  type: NotificationType;
  stepName?: string;
  userEmail?: string;
  userName?: string;
}

function buildEmailContent(
  type: NotificationType,
  appName: string,
  stepName?: string,
  userName?: string,
): { subject: string; html: string } {
  const greeting = userName ? `Hi ${userName},` : 'Hello,';

  const wrap = (body: string) => `
    <div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#f9fafb;border-radius:12px">
      <h2 style="color:#1d4ed8;margin:0 0 16px">${appName}</h2>
      ${body}
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
      <p style="color:#9ca3af;font-size:12px;margin:0">
        You're receiving this because you registered on ${appName}.
        If you didn't, please ignore this email.
      </p>
    </div>`;

  switch (type) {
    case 'welcome':
      return {
        subject: `Welcome to ${appName} — let's get started`,
        html: wrap(`
          <p style="color:#374151;margin:0 0 8px">${greeting}</p>
          <p style="color:#374151;margin:0 0 16px">
            We're excited to have you on board. Complete your profile in just a few steps
            and start your investment journey today.
          </p>
          <p style="color:#6b7280;font-size:13px">This usually takes about 10 minutes.</p>`),
      };

    case 'step_completed':
      return {
        subject: `Step completed: ${stepName}`,
        html: wrap(`
          <p style="color:#374151;margin:0 0 8px">${greeting}</p>
          <p style="color:#374151;margin:0 0 16px">
            Great progress! You've completed the <strong>${stepName}</strong> step.
            Keep going — you're one step closer to activating your account.
          </p>`),
      };

    case 'kyc_submitted':
      return {
        subject: `KYC documents received — under review`,
        html: wrap(`
          <p style="color:#374151;margin:0 0 8px">${greeting}</p>
          <p style="color:#374151;margin:0 0 16px">
            We've received your KYC documents and our team is reviewing them.
            This typically takes <strong>1–2 business days</strong>. We'll notify you once the review is complete.
          </p>
          <p style="color:#6b7280;font-size:13px">No action is required from your side right now.</p>`),
      };

    case 'onboarding_completed':
      return {
        subject: `Your ${appName} account is ready`,
        html: wrap(`
          <p style="color:#374151;margin:0 0 8px">${greeting}</p>
          <p style="color:#374151;margin:0 0 16px">
            Congratulations! Your onboarding is complete. Your account is now active
            and you can start exploring investment opportunities.
          </p>
          <div style="background:#dbeafe;border-radius:8px;padding:16px;margin:0 0 16px">
            <p style="color:#1d4ed8;font-weight:600;margin:0">What's next?</p>
            <ul style="color:#1e40af;margin:8px 0 0;padding-left:20px">
              <li>Explore curated mutual funds</li>
              <li>Set your first investment goal</li>
              <li>Start a SIP from ₹500/month</li>
            </ul>
          </div>`),
      };
  }
}

async function sendEmail(
  to: string,
  subject: string,
  html: string,
): Promise<void> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('FROM_EMAIL') ?? 'noreply@example.com';

  if (!apiKey) {
    console.log(`[DEV] Email skipped (no RESEND_API_KEY). To: ${to} | Subject: ${subject}`);
    return;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error('Resend error:', err);
    throw new Error(`Email delivery failed: ${err}`);
  }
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

    // Allow service-role key (internal calls from other functions) or user JWT
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    if (token !== serviceKey) {
      const { data: { user }, error: authErr } = await sb.auth.getUser(token);
      if (authErr || !user) return json({ error: 'Unauthorized' }, 401);
    }

    // ── Parse request ─────────────────────────────────────────────────────────
    const { userId, type, stepName, userEmail, userName }: NotificationRequest = await req.json();

    if (!userId || !type) return json({ error: 'userId and type are required' }, 400);

    const appName = Deno.env.get('APP_NAME') ?? 'Investment Platform';

    // ── Notification content ──────────────────────────────────────────────────
    const contentMap: Record<NotificationType, { title: string; message: string; notifType: string }> = {
      welcome: {
        title: `Welcome to ${appName}!`,
        message: `We're excited to have you on board. Let's complete your profile to get started.`,
        notifType: 'success',
      },
      step_completed: {
        title: 'Step completed',
        message: stepName
          ? `You've completed the "${stepName}" step. Keep going!`
          : 'Great progress on your onboarding.',
        notifType: 'info',
      },
      kyc_submitted: {
        title: 'KYC documents submitted',
        message: 'Your documents are under review. We'll notify you within 1–2 business days.',
        notifType: 'info',
      },
      onboarding_completed: {
        title: 'Onboarding complete!',
        message: 'Your account is fully set up. Start exploring investment opportunities.',
        notifType: 'success',
      },
    };

    const content = contentMap[type];
    if (!content) return json({ error: `Unknown notification type: ${type}` }, 400);

    // ── Create in-app notification ────────────────────────────────────────────
    const { error: notifErr } = await sb
      .from('notifications')
      .insert({
        user_id: userId,
        title: content.title,
        message: content.message,
        type: content.notifType,
        category: 'onboarding',
      });

    if (notifErr) throw notifErr;

    // ── Send email (non-fatal — don't fail the request if email fails) ────────
    let emailSent = false;
    if (userEmail) {
      try {
        const { subject, html } = buildEmailContent(type, appName, stepName, userName);
        await sendEmail(userEmail, subject, html);
        emailSent = true;
      } catch (emailErr) {
        console.error('Email delivery error (non-fatal):', emailErr);
      }
    }

    return json({ success: true, message: 'Notification sent', emailSent });
  } catch (err) {
    console.error('send-onboarding-notification:', err);
    return json({ error: 'Internal server error', details: (err as Error).message }, 500);
  }
});
