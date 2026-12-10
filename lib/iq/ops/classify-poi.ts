/**
 * Ops task `classify_poi` — the "Phase 3 classifier" over `iq_poi`.
 *
 * D5 (the Overture base map) reports itself `partial` until at least one row
 * of the metro carries a sub-cuisine, because the competitor guard's metro
 * counts ("this metro has N Cantonese places, 0 inside the pool → crawl
 * anomaly") are built from those labels. Until now nothing ever wrote them:
 * the per-report pipeline classifies candidates in memory and throws the
 * result away, so a freshly loaded metro stayed `partial` forever and the
 * report's completeness stayed under the 60 gate.
 *
 * This task runs the same deterministic classifier (`classifyCandidate`:
 * category mapping → name keywords → Chinese-category fallback) over every
 * row not yet examined and writes `sub_cuisine` / `sub_cuisine_confidence` /
 * `sub_cuisine_method` back. Rows the rules cannot place are marked
 * `sub_cuisine_method = 'none'` so a re-run skips them; a later LLM pass can
 * target exactly those. Pages of 1,000 rows, budget-aware, resumable.
 */
import { classifyCandidate } from '../engines/competitor';
import { supabaseAdmin } from '@/lib/server/supabase-admin';

export interface ClassifyPoiRow {
  id: string;
  metro: string;
  name: string | null;
  names_json: unknown;
  lat: number;
  lng: number;
  taxonomy_path: string[] | null;
  primary_category: string | null;
  operating_status: string | null;
  brand: string | null;
}

export interface ClassifyPoiWrite {
  id: string;
  metro: string;
  lat: number;
  lng: number;
  sub_cuisine: string | null;
  sub_cuisine_confidence: number | null;
  sub_cuisine_method: 'rule' | 'keyword' | 'none';
}

export interface ClassifyPoiDeps {
  /** Next page of rows whose `sub_cuisine_method` is null (any order that is stable between calls). */
  page: (metro: string, limit: number) => Promise<ClassifyPoiRow[]>;
  write: (rows: ClassifyPoiWrite[]) => Promise<void>;
  now?: () => number;
}

export interface ClassifyPoiResult {
  ok: boolean;
  metro: string;
  dry_run: boolean;
  scanned: number;
  classified: number;
  unclassified: number;
  by_sub_cuisine: Record<string, number>;
  by_method: Record<string, number>;
  /** True when the budget ran out before the last page; call again to continue. */
  truncated: boolean;
  elapsed_ms: number;
  cost_usd: 0;
}

export const CLASSIFY_PAGE = 1_000;
const CONFIDENCE: Record<'rule' | 'keyword', number> = { rule: 0.9, keyword: 0.7 };

/** Pure classification of one row (exported for tests). */
export function classifyPoiRow(r: ClassifyPoiRow): ClassifyPoiWrite {
  const common = (r.names_json as { common?: Record<string, string> | null } | null)?.common ?? null;
  const name_zh = common && typeof common === 'object' ? (common['zh'] ?? common['zh-Hans'] ?? common['zh-Hant'] ?? null) : null;
  const cls = classifyCandidate({
    id: r.id,
    source: 'overture',
    name: r.name ?? '',
    name_zh,
    lat: r.lat,
    lng: r.lng,
    categories: r.taxonomy_path ?? [],
    primary_category: r.primary_category,
    operating_status: r.operating_status ?? 'unknown',
    brand: r.brand,
  });
  const method = cls.sub_cuisine && cls.method ? cls.method : 'none';
  return {
    id: r.id,
    metro: r.metro,
    lat: r.lat,
    lng: r.lng,
    sub_cuisine: cls.sub_cuisine,
    sub_cuisine_confidence: method === 'none' ? null : CONFIDENCE[method],
    sub_cuisine_method: method,
  };
}

export function defaultClassifyPoiDeps(): ClassifyPoiDeps {
  const sb = supabaseAdmin();
  return {
    page: async (metro, limit) => {
      const { data, error } = await sb
        .from('iq_poi')
        .select('id,metro,name,names_json,lat,lng,taxonomy_path,primary_category,operating_status,brand')
        .eq('metro', metro)
        .is('sub_cuisine_method', null)
        .order('id')
        .limit(limit);
      if (error) throw new Error(`iq_poi read: ${error.message}`);
      return (data ?? []) as ClassifyPoiRow[];
    },
    write: async (rows) => {
      const { error } = await sb.from('iq_poi').upsert(rows, { onConflict: 'id' });
      if (error) throw new Error(`iq_poi write: ${error.message}`);
    },
  };
}

export async function classifyPoi(opts: { metro: string; dryRun?: boolean; budgetMs?: number; log?: (m: string) => void }, deps: ClassifyPoiDeps = defaultClassifyPoiDeps()): Promise<ClassifyPoiResult> {
  const now = deps.now ?? Date.now;
  const t0 = now();
  const budget = opts.budgetMs ?? 240_000;
  const log = opts.log ?? (() => {});
  const by_sub_cuisine: Record<string, number> = {};
  const by_method: Record<string, number> = {};
  let scanned = 0;
  let classified = 0;
  let truncated = false;
  for (;;) {
    if (now() - t0 > budget * 0.85) {
      truncated = true;
      break;
    }
    const rows = await deps.page(opts.metro, CLASSIFY_PAGE);
    if (!rows.length) break;
    const writes = rows.map(classifyPoiRow);
    for (const w of writes) {
      scanned++;
      by_method[w.sub_cuisine_method] = (by_method[w.sub_cuisine_method] ?? 0) + 1;
      if (w.sub_cuisine) {
        classified++;
        by_sub_cuisine[w.sub_cuisine] = (by_sub_cuisine[w.sub_cuisine] ?? 0) + 1;
      }
    }
    if (opts.dryRun) {
      // A dry run cannot mark rows, so one page is all it can look at without looping forever.
      if (rows.length === CLASSIFY_PAGE) truncated = true;
      break;
    }
    for (let i = 0; i < writes.length; i += 500) await deps.write(writes.slice(i, i + 500));
    log(`classify_poi ${opts.metro}: +${rows.length} scanned, ${classified} classified so far`);
    if (rows.length < CLASSIFY_PAGE) break;
  }
  return { ok: true, metro: opts.metro, dry_run: Boolean(opts.dryRun), scanned, classified, unclassified: scanned - classified, by_sub_cuisine, by_method, truncated, elapsed_ms: now() - t0, cost_usd: 0 };
}
