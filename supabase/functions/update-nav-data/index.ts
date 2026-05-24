/**
 * update-nav-data Edge Function
 *
 * Fetches current NAV data from the AMFI India API and updates
 * mutual_funds.current_nav and mutual_funds.nav_updated_at for all
 * funds whose isin_code matches a record in the AMFI dataset.
 *
 * Intended to be called daily via a pg_cron job or Supabase scheduled
 * function. No external secrets required.
 *
 * AMFI NAV endpoint: https://www.amfiindia.com/spages/NAVAll.txt
 * Format (pipe-delimited):
 *   Scheme Code;ISIN Div Payout/ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date
 */

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const AMFI_URL = 'https://www.amfiindia.com/spages/NAVAll.txt';

interface NavRecord {
  isin: string;
  nav: number;
  date: string;
}

async function fetchAmfiNav(): Promise<Map<string, NavRecord>> {
  const res = await fetch(AMFI_URL);
  if (!res.ok) throw new Error(`AMFI fetch failed: ${res.status} ${res.statusText}`);

  const text = await res.text();
  const navMap = new Map<string, NavRecord>();

  for (const line of text.split('\n')) {
    const parts = line.trim().split(';');
    // Valid data lines have 6 fields
    if (parts.length < 6) continue;

    const [, isinGrowth, isinDivReinvest, , navStr, dateStr] = parts;
    const nav = parseFloat(navStr);
    if (isNaN(nav) || nav <= 0) continue;

    const record: NavRecord = { isin: '', nav, date: dateStr.trim() };

    if (isinGrowth && isinGrowth.trim().length === 12) {
      navMap.set(isinGrowth.trim(), { ...record, isin: isinGrowth.trim() });
    }
    if (isinDivReinvest && isinDivReinvest.trim().length === 12) {
      navMap.set(isinDivReinvest.trim(), { ...record, isin: isinDivReinvest.trim() });
    }
  }

  return navMap;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });

  try {
    // ── Optional: simple bearer check (internal cron calls with service key) ──
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Allow calls with either the service role key directly or a valid user JWT.
    // For cron invocations the service role key is passed as the bearer token.
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);

    if (token && token !== serviceKey) {
      const { data: { user }, error } = await sb.auth.getUser(token);
      if (error || !user) return json({ error: 'Unauthorized' }, 401);
    }

    // ── Fetch active funds with ISIN codes from DB ────────────────────────────
    const { data: funds, error: fundsErr } = await sb
      .from('mutual_funds')
      .select('id, isin_code')
      .not('isin_code', 'is', null)
      .eq('is_active', true);

    if (fundsErr) throw fundsErr;
    if (!funds || funds.length === 0) {
      return json({ success: true, message: 'No funds with ISIN codes found', updated: 0 });
    }

    // ── Fetch NAV data from AMFI ──────────────────────────────────────────────
    const navMap = await fetchAmfiNav();

    // ── Batch update matching funds ───────────────────────────────────────────
    const navTimestamp = new Date().toISOString();
    let updated = 0;
    const errors: string[] = [];

    for (const fund of funds) {
      const record = navMap.get(fund.isin_code);
      if (!record) continue;

      const { error: updateErr } = await sb
        .from('mutual_funds')
        .update({
          current_nav: record.nav,
          nav_updated_at: navTimestamp,
          updated_at: navTimestamp,
        })
        .eq('id', fund.id);

      if (updateErr) {
        errors.push(`${fund.isin_code}: ${updateErr.message}`);
      } else {
        updated++;
      }
    }

    const response = {
      success: true,
      message: `NAV update complete`,
      total_funds: funds.length,
      updated,
      skipped: funds.length - updated - errors.length,
      errors: errors.length > 0 ? errors : undefined,
    };

    console.log('update-nav-data:', response);
    return json(response);
  } catch (err) {
    console.error('update-nav-data:', err);
    return json({ error: 'Internal server error', details: (err as Error).message }, 500);
  }
});
