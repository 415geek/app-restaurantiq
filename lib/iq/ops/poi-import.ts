/**
 * POI import (ops task `poi_import`): rows produced offline by
 * scripts/load_overture.py are POSTed in chunks and upserted into `iq_poi`.
 *
 * Why an HTTP path at all: the Overture loader needs DuckDB, which the
 * serverless runtime cannot run, and the only machine that can run it does not
 * always hold the Supabase service key (a sandbox, a laptop without the .env).
 * The loader writes JSON; this endpoint, gated by the same secret as every ops
 * task, takes that JSON. The GitHub Actions job writes through PostgREST
 * directly and does not need it.
 *
 * Upsert semantics match the loader's own: conflict on `id`; `first_seen` and
 * every `sub_cuisine*` column are never sent, so the Phase 3 classifier output
 * and the first-seen date survive a refresh.
 */
import { z } from 'zod';

export const POI_IMPORT_MAX_ROWS = 2_000;
const BATCH = 500;

const nullableStr = z.string().nullable().optional();
const num = z.number().finite();

export const poiImportRowSchema = z.object({
  id: z.string().min(1).max(200),
  metro: z.string().min(1).max(40),
  name: nullableStr,
  names_json: z.unknown().optional(),
  lat: num.min(-90).max(90),
  lng: num.min(-180).max(180),
  taxonomy_path: z.array(z.string()).nullable().optional(),
  primary_category: nullableStr,
  operating_status: nullableStr,
  confidence: z.number().nullable().optional(),
  brand: nullableStr,
  address: nullableStr,
  sources_json: z.unknown().optional(),
  release: nullableStr,
  /** YYYY-MM-DD */
  last_seen: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export type PoiImportRow = z.infer<typeof poiImportRowSchema>;

export const poiImportBodySchema = z.object({
  rows: z.array(z.unknown()).min(1).max(POI_IMPORT_MAX_ROWS),
});

export interface PoiImportResult {
  ok: boolean;
  received: number;
  upserted: number;
  rejected: number;
  /** First few validation messages, for the operator. */
  rejected_samples: string[];
  metros: Record<string, number>;
  error?: string;
}

export interface PoiUpsertClient {
  upsert(rows: Record<string, unknown>[]): Promise<{ error: { message: string } | null }>;
}

/** Validate, drop columns the loader must never overwrite, upsert in batches. Pure apart from the injected client. */
export async function importPoiRows(body: unknown, client: PoiUpsertClient): Promise<PoiImportResult> {
  const parsed = poiImportBodySchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, received: 0, upserted: 0, rejected: 0, rejected_samples: [], metros: {}, error: `body: ${parsed.error.issues[0]?.message ?? 'invalid'}` };
  }
  const rows: Record<string, unknown>[] = [];
  const samples: string[] = [];
  let rejected = 0;
  const metros: Record<string, number> = {};
  for (const raw of parsed.data.rows) {
    const r = poiImportRowSchema.safeParse(raw);
    if (!r.success) {
      rejected++;
      if (samples.length < 5) samples.push(`${(raw as { id?: unknown })?.id ?? '?'}: ${r.error.issues[0]?.path.join('.')} ${r.error.issues[0]?.message}`);
      continue;
    }
    const row = r.data;
    rows.push({
      id: row.id,
      metro: row.metro,
      name: row.name ?? null,
      names_json: row.names_json ?? null,
      lat: row.lat,
      lng: row.lng,
      taxonomy_path: row.taxonomy_path ?? null,
      primary_category: row.primary_category ?? null,
      operating_status: row.operating_status ?? 'unknown',
      confidence: row.confidence ?? null,
      brand: row.brand ?? null,
      address: row.address ?? null,
      sources_json: row.sources_json ?? null,
      release: row.release ?? null,
      last_seen: row.last_seen ?? new Date().toISOString().slice(0, 10),
    });
    metros[row.metro] = (metros[row.metro] ?? 0) + 1;
  }
  let upserted = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    const { error } = await client.upsert(chunk);
    if (error) return { ok: false, received: parsed.data.rows.length, upserted, rejected, rejected_samples: samples, metros, error: `upsert failed at row ${i}: ${error.message}` };
    upserted += chunk.length;
  }
  return { ok: true, received: parsed.data.rows.length, upserted, rejected, rejected_samples: samples, metros };
}
