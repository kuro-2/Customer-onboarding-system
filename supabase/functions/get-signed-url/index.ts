/**
 * get-signed-url Edge Function
 *
 * Generates a short-lived signed URL for a KYC document stored in the
 * private 'kyc-documents' bucket. Enforces ownership: the requester's
 * user_id must be the first path segment of the storage_path.
 *
 * No additional secrets required — uses SUPABASE_SERVICE_ROLE_KEY (auto-set).
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour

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
    const { storage_path } = await req.json() as { storage_path?: string };

    if (!storage_path || typeof storage_path !== 'string') {
      return json({ error: 'storage_path is required' }, 400);
    }

    // ── Ownership check ───────────────────────────────────────────────────────
    // Storage paths are '<user_id>/<documentType>_<timestamp>.<ext>'
    // The first segment MUST equal the authenticated user's ID.
    const ownerSegment = storage_path.split('/')[0];
    if (ownerSegment !== user.id) {
      return json({ error: 'Forbidden' }, 403);
    }

    // ── Verify record exists in kyc_documents ─────────────────────────────────
    const { data: doc, error: docErr } = await sb
      .from('kyc_documents')
      .select('id')
      .eq('user_id', user.id)
      .eq('storage_path', storage_path)
      .maybeSingle();

    if (docErr) throw docErr;
    if (!doc) return json({ error: 'Document not found' }, 404);

    // ── Generate signed URL ───────────────────────────────────────────────────
    const { data: signedData, error: signedErr } = await sb
      .storage
      .from('kyc-documents')
      .createSignedUrl(storage_path, SIGNED_URL_TTL_SECONDS);

    if (signedErr) throw signedErr;

    return json({
      signed_url: signedData.signedUrl,
      expires_in: SIGNED_URL_TTL_SECONDS,
    });
  } catch (err) {
    console.error('get-signed-url:', err);
    return json({ error: 'Internal server error', details: (err as Error).message }, 500);
  }
});
