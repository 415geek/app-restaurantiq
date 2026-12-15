import { NextResponse } from 'next/server';
import { after } from 'next/server';
import { iqGetReport, iqHasReportModelColumn } from '@/lib/funnel/iq-repository';
import { markUpgrade, professionalEvidenceDigest, verifyWorkerSecret } from '@/lib/funnel/iq-report-job';
import { toLocale } from '@/lib/i18n/locale';
import { generateReport360ForRow, generateReport360Narratives, needsNarrativePass } from '@/lib/iq/generate';
import { ensureRuntimeConfig } from '@/lib/server/runtime-config';

export const runtime = 'nodejs';
export const maxDuration = 300;
/** The narrative pass (17 pages, 4 at a time, 45 s per call) is not started with less than this left. */
const NARRATIVE_MIN_BUDGET_MS = 150_000;
/** Time kept back from the invocation limit for the narrative pass's own save. */
const PERSIST_MARGIN_MS = 25_000;

/**
 * 360° report generation for a paid row.
 *   POST /api/iq/report360/:id            → 202, runs in the background (after())
 *   POST /api/iq/report360/:id?sync=1     → waits and returns { tier, total, verdict, gates } (ops / worker only)
 *   GET  /api/iq/report360/:id            → status: whether report_model_json exists, tier, cost
 * Auth: the row must be paid; sync mode additionally requires the worker secret.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureRuntimeConfig();
  const { id } = await params;
  const row = await iqGetReport(id);
  if (!row) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!row.paid) return NextResponse.json({ error: 'unpaid' }, { status: 403 });
  const model = row.report_model_json as { meta?: { tier?: string; cost_usd?: number; generated_at?: string; precheck_reasons?: string[]; narrative_pass?: string }; score?: { total?: number; verdict?: string } } | null | undefined;
  const migration_needed = model ? false : !(await iqHasReportModelColumn());
  return NextResponse.json({
    ready: Boolean(model),
    migration_needed,
    precheck_reasons: model?.meta?.precheck_reasons ?? [],
    tier: row.report_tier ?? model?.meta?.tier ?? null,
    generated_at: model?.meta?.generated_at ?? null,
    cost_usd: row.report_cost_usd ?? model?.meta?.cost_usd ?? null,
    total: model?.score?.total ?? null,
    verdict: model?.score?.verdict ?? null,
    // 'template' after a core-only run: a non-force POST then runs the narrative pass.
    narrative_pass: model?.meta?.narrative_pass ?? null,
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureRuntimeConfig();
  const { id } = await params;
  const url = new URL(req.url);
  const sync = url.searchParams.get('sync') === '1';
  const row = await iqGetReport(id);
  if (!row) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!row.paid) return NextResponse.json({ error: 'unpaid' }, { status: 403 });
  if (sync) {
    if (!verifyWorkerSecret(req.headers.get('x-iq-worker-secret'))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const r = await generateReport360ForRow(id);
    if (!r) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    return NextResponse.json({ tier: r.model.meta.tier, total: r.model.score.total, verdict: r.model.score.verdict, cost_usd: r.cost_usd, elapsed_ms: r.elapsed_ms, persisted: r.persisted, gates: r.gates.failures });
  }
  const force = url.searchParams.get('force') === '1';
  // v4 §1.5: the professional narrative pass — prose rewritten around the SAME
  // frozen numbers with the research the enrich stage gathered. Its outcome is
  // recorded on the row so the report page can say ready / no change / failed.
  if (url.searchParams.get('pass') === 'pro') {
    if (!row.report_model_json) return NextResponse.json({ error: 'no_model' }, { status: 409 });
    after(async () => {
      try {
        const language = toLocale(row.language);
        const evidence = professionalEvidenceDigest(row, language);
        const r = await generateReport360Narratives(id, { pass: 'llm-pro', evidence });
        if (!r) await markUpgrade(id, 'failed', 'stored model could not be loaded');
        else if (!r.persisted) await markUpgrade(id, 'failed', 'professional prose could not be persisted');
        else await markUpgrade(id, r.changed ? 'ready' : 'no_change');
        console.log(`[iq360] report ${id}: professional pass ${r ? `persisted=${r.persisted} changed=${r.changed}` : 'skipped'}`);
      } catch (e) {
        console.error('[iq360] professional pass failed', id, e);
        await markUpgrade(id, 'failed', e instanceof Error ? e.message : String(e));
      }
    });
    return NextResponse.json({ status: 'running', phase: 'narrative-pro' }, { status: 202 });
  }
  // §4.1 单一结论源: the deterministic core already ran before the web draft, so a
  // stored model here needs PROSE only — never a second run that would recompute
  // the conclusion the customer has already been shown.
  if (row.report_model_json && !force) {
    if (!needsNarrativePass(row.report_model_json)) {
      return NextResponse.json({ status: 'ready', tier: row.report_tier ?? null }, { status: 200 });
    }
    const t0 = Date.now();
    after(async () => {
      try {
        const r = await generateReport360Narratives(id, { deadlineAt: t0 + maxDuration * 1000 - PERSIST_MARGIN_MS });
        console.log(`[iq360] report ${id}: narratives ${r ? `persisted=${r.persisted} pass=${r.model.meta.narrative_pass}` : 'skipped'}`);
      } catch (e) {
        console.error('[iq360] narrative pass failed', id, e);
      }
    });
    return NextResponse.json({ status: 'running', phase: 'narrative' }, { status: 202 });
  }
  // A forced regeneration used to run the data pipeline, the engines AND every page's
  // model call in this one invocation and save only at the end. A dense trade area
  // (1115 Clement St, 2026-12-15) crossed the 300 s limit and the whole run was lost.
  // Same order as the paid flow (lib/funnel/iq-report-job.ts): the deterministic core
  // with template prose is saved first; the narrative pass follows only when enough
  // of this invocation is left, and otherwise a later non-force POST runs it.
  after(async () => {
    const t0 = Date.now();
    try {
      const r = await generateReport360ForRow(id, { narrative: false });
      const coreMs = Date.now() - t0;
      console.log(`[iq360] report ${id}: core tier=${r?.model.meta.tier} total=${r?.model.score.total} cost=$${r?.cost_usd} persisted=${r?.persisted} in ${Math.round(coreMs / 1000)}s`);
      if (!r?.persisted) return;
      const left = maxDuration * 1000 - coreMs;
      if (left < NARRATIVE_MIN_BUDGET_MS) {
        console.log(`[iq360] report ${id}: narrative pass deferred (${Math.round(left / 1000)}s left); template prose is saved`);
        return;
      }
      const n = await generateReport360Narratives(id, { deadlineAt: t0 + maxDuration * 1000 - PERSIST_MARGIN_MS });
      console.log(`[iq360] report ${id}: narratives ${n ? `persisted=${n.persisted} pass=${n.model.meta.narrative_pass}` : 'skipped'} in ${Math.round((Date.now() - t0 - coreMs) / 1000)}s`);
    } catch (e) {
      console.error('[iq360] generation failed', id, e);
    }
  });
  return NextResponse.json({ status: 'running', phase: 'core' }, { status: 202 });
}
