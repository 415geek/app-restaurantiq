/**
 * Runtime configuration from the database (public.iq_settings).
 *
 * Why: the operator cannot always reach the Vercel dashboard, but the app
 * always reaches Supabase with its service role. Allow-listed rows in
 * iq_settings are copied onto process.env once per serverless instance (and
 * refreshed every 5 minutes).
 *
 * Two classes of key, with different precedence (审计整改 2026-12-04):
 *
 *   - SETTINGS (feature switches, contact details, engine mode): the database
 *     OVERRIDES the deployment env, so an operator can flip them without a
 *     redeploy.
 *   - SECRETS (API keys, tokens, connection strings): the deployment env is
 *     authoritative. A row is applied only as a FALLBACK when the deployment
 *     carries no value at all. A stale key in the table used to shadow a fresh
 *     key on Vercel for months (the September Google key kept being applied
 *     after it had been regenerated), and nothing in the dashboard showed it.
 *     Shadowed rows are now logged by name so the operator can delete them.
 *
 * Call `await ensureRuntimeConfig()` at the top of any route that needs these
 * keys. Never throws; without Supabase env it is a no-op.
 */
import { supabaseAdmin } from '@/lib/server/supabase-admin';
import { envValue } from '@/lib/env-value';

/** Non-secret settings: the table wins over the deployment env. */
export const RUNTIME_SETTING_KEYS = [
  'GOOGLE_PLACES_BILLED',
  'IQ360_AUTO',
  'IQ_ENGINE',
  'IQ_STRUCTURED_OUTPUT',
  'IQ_EMAIL_FROM',
  'SUPPORT_WHATSAPP',
  'SUPPORT_EMAIL',
] as const;

/** Secrets: the deployment env wins; the table only fills a key the deployment does not carry. */
export const RUNTIME_SECRET_KEYS = [
  'GOOGLE_MAPS_API_KEY',
  'MAPBOX_TOKEN',
  'CRON_SECRET',
  'TAVILY_API_KEY',
  'BRAVE_SEARCH_API_KEY',
  'CENSUS_API_KEY',
  'IQ_PRINT_TOKEN',
  'RESEND_API_KEY',
  'YELP_API_KEY',
  'DATABASE_URL',
] as const;

/** Every key the table may carry (kept for callers and the ops UI). */
export const RUNTIME_CONFIG_KEYS = [...RUNTIME_SETTING_KEYS, ...RUNTIME_SECRET_KEYS] as const;

export interface RuntimeConfigApplyResult {
  /** Keys written onto process.env, with their values. */
  applied: Record<string, string>;
  /** Secret rows left alone because the deployment env already carries the key. */
  shadowed: string[];
  /** Rows ignored because the key is not allow-listed or the value is empty. */
  ignored: string[];
}

/**
 * Pure decision: which rows get written onto `env` and which are shadowed.
 * Exported for tests; `ensureRuntimeConfig` feeds it the live table and process.env.
 */
export function applyRuntimeRows(
  rows: Array<{ key: unknown; value: unknown }>,
  env: Record<string, string | undefined> = process.env,
): RuntimeConfigApplyResult {
  const settings = new Set<string>(RUNTIME_SETTING_KEYS);
  const secrets = new Set<string>(RUNTIME_SECRET_KEYS);
  const applied: Record<string, string> = {};
  const shadowed: string[] = [];
  const ignored: string[] = [];
  for (const row of rows) {
    const k = String(row.key ?? '').trim();
    const v = typeof row.value === 'string' ? row.value.trim() : '';
    if (!v || (!settings.has(k) && !secrets.has(k))) {
      if (k) ignored.push(k);
      continue;
    }
    if (secrets.has(k)) {
      const current = env[k] == null ? '' : String(env[k]).trim().replace(/^["']|["']$/g, '');
      if (current) {
        shadowed.push(k);
        continue;
      }
    }
    env[k] = v;
    applied[k] = v;
  }
  return { applied, shadowed, ignored };
}

const TTL_MS = 5 * 60_000;
let loadedAt = 0;
let inflight: Promise<void> | null = null;
let applied: Record<string, string> = {};

export async function ensureRuntimeConfig(): Promise<Record<string, string>> {
  if (Date.now() - loadedAt < TTL_MS) return applied;
  if (inflight) {
    await inflight;
    return applied;
  }
  inflight = (async () => {
    if (!envValue('SUPABASE_URL') || !envValue('SUPABASE_SERVICE_ROLE_KEY')) {
      loadedAt = Date.now();
      return;
    }
    try {
      const sb = supabaseAdmin();
      const { data, error } = await sb.from('iq_settings').select('key, value');
      if (error) {
        // Table missing (migration 0010 not applied) or transient — keep env as is.
        loadedAt = Date.now();
        return;
      }
      const result = applyRuntimeRows(data ?? []);
      applied = result.applied;
      loadedAt = Date.now();
      if (Object.keys(result.applied).length) console.log(`[runtime-config] applied ${Object.keys(result.applied).join(', ')} from iq_settings`);
      if (result.shadowed.length) {
        console.warn(`[runtime-config] iq_settings rows ignored because the deployment env already carries the secret: ${result.shadowed.join(', ')} — delete the rows or keep them in sync`);
      }
    } catch (e) {
      console.warn('[runtime-config] load failed (using deployment env):', e instanceof Error ? e.message : e);
      loadedAt = Date.now();
    }
  })();
  try {
    await inflight;
  } finally {
    inflight = null;
  }
  return applied;
}
