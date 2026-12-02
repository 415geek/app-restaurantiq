/**
 * 评审 Spec §4.1 单一结论源 (P0-A) — THE conclusion.
 *
 * Symptom this module removes (report a7217ad7, 1115 Clement St, egg tart): the
 * same paid report showed 71 / 有条件可做 / break-even $51,937 on the web page and
 * 76.8 / 可做 / $48,807 in the 360° PDF, because the web score came from the LLM
 * (`risk_audit.overall_score`) and the web break-even from a second finance
 * engine. A paying customer saw both and asked for a refund.
 *
 * Rules enforced here:
 *   1. `conclusionFromModel` is the ONLY place a verdict or a break-even is derived.
 *   2. The object it returns is stored on the row (`report_model_json.conclusion`)
 *      and is what BOTH surfaces print — the PDF never recomputes
 *      (`reconcileModelToConclusion` is the interim safety net, 临时方案).
 *   3. The verdict thresholds live once, in `defaults.yaml` → `verdict`, and the
 *      printed rule text is generated from them (`verdictRuleText`).
 */
import { pick, type Locale } from '@/lib/i18n/locale';
import { getDefaults } from '../params';
import type { ReportModel } from '../model/schema';
import type { Conclusion, ConclusionScenario, Verdict } from './schema';
import { baseRevenueOf, dimensionLabel, occupancyCostPct, snapshotIdFor, VERDICT_COPY, verdictRuleTextFor } from './display';

/**
 * Presentation helpers live in ./display (client-safe: no YAML loader), and are
 * re-exported here so server code has ONE import point for the conclusion.
 */
export * from './display';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The one verdict rule (§4.5): ≥ go → GO, ≥ conditional → CONDITIONAL_GO, else NO_GO. */
export function verdictThresholds(): { go: number; conditional: number } {
  const v = getDefaults().verdict;
  return { go: v.go, conditional: v.conditional };
}

/**
 * v4 §1.2 完整度 → 判定的硬联动. ONE threshold set, the same numbers the report
 * prints on its methods page ("低于 60 分门槛"):
 *
 *   completeness < 60                → verdict capped at CONDITIONAL_GO, and the cover may not say GO
 *   completeness < 45                → INSUFFICIENT_DATA: facts and data-gap guidance only
 *   competitor pool quality < 0.4    → INSUFFICIENT_DATA (the report that prompted this had 0.24)
 *
 * The report that prompted this printed "数据完整度 49，低于 60 分门槛" and
 * labelled itself a preliminary edition, and still carried GO 79.2 on the
 * cover, the summary and the closing page: the gate existed, but nothing
 * read it.
 */
export const GO_MIN_COMPLETENESS = 60;
/** …and below this, no verdict is issued at all. */
export const INSUFFICIENT_COMPLETENESS = 45;
/** Kept as an alias for existing callers; the semantics moved to INSUFFICIENT_COMPLETENESS. */
export const CONDITIONAL_MIN_COMPLETENESS = INSUFFICIENT_COMPLETENESS;
/** Competitor component quality (0–1, from the confidence engine) below which the pool cannot carry a verdict. */
export const MIN_POOL_QUALITY = 0.4;
/**
 * 审计 §10: N/A dimensions carry no weight. Below this scored weight (of 100) no
 * verdict is issued; below GO_MIN_SCORED_WEIGHT the verdict is capped at
 * CONDITIONAL GO — a GO must rest on at least 80 % of the scorecard.
 */
export const MIN_SCORED_WEIGHT = 60;
export const GO_MIN_SCORED_WEIGHT = 80;

export interface VerdictCapInput {
  /** `confidence.total` — the weighted data completeness, 0–100. */
  completeness?: number | null;
  /**
   * §3.1: a competitor search still at the API's per-call cap. Kept for callers
   * and tests; the cost of truncation is carried by `completeness`, not by an
   * extra cap here.
   */
  poolTruncated?: boolean;
  /** Any core source that came back degraded. */
  coreSourceDegraded?: boolean;
  /** `confidence.components.competitors.quality` — 0, 0.5, 1, or the truncation-discounted value. */
  poolQuality?: number | null;
  /**
   * v4 §1.3: an input (rent, size, ticket) failed the sanity check and is
   * waiting for the user to confirm it. Until then the verdict is locked at
   * CONDITIONAL_GO — the number that would have swung the score is not in it.
   */
  inputPendingConfirmation?: boolean;
  /** `score.scored_weight` — Σ weight of the dimensions that could be scored (0–100). */
  scoredWeight?: number | null;
}

/**
 * Returns the strongest verdict the evidence permits, so callers clamp rather
 * than compute. `'INSUFFICIENT_DATA'` means the evidence does not support any
 * verdict — the caller prints that, instead of guessing.
 */
export function verdictCap(input: VerdictCapInput): Verdict {
  // Truncation is NOT capped separately: it already costs the competitor
  // component of `completeness` (zeroed when the pool is also thin, discounted
  // when it is substantive). Capping again on top double-counted it, and since
  // a dense Chinese trade area is truncated as a matter of course, that made GO
  // unreachable in precisely the markets this product is for.
  if (input.poolQuality != null && input.poolQuality < MIN_POOL_QUALITY) return 'INSUFFICIENT_DATA';
  // Completeness omitted means the caller is not the one that knows the evidence
  // (the pure score → verdict path); only an explicit number can clamp.
  if (input.completeness != null) {
    if (input.completeness < INSUFFICIENT_COMPLETENESS) return 'INSUFFICIENT_DATA';
    if (input.completeness < GO_MIN_COMPLETENESS) return 'CONDITIONAL_GO';
  }
  if (input.scoredWeight != null) {
    if (input.scoredWeight < MIN_SCORED_WEIGHT) return 'INSUFFICIENT_DATA';
    if (input.scoredWeight < GO_MIN_SCORED_WEIGHT) return 'CONDITIONAL_GO';
  }
  if (input.coreSourceDegraded || input.inputPendingConfirmation) return 'CONDITIONAL_GO';
  return 'GO';
}

const VERDICT_RANK: Record<Verdict, number> = { INSUFFICIENT_DATA: -1, NO_GO: 0, CONDITIONAL_GO: 1, GO: 2 };

/**
 * Score → verdict. The missing-rent cap stays: without a real rent the model has
 * no occupancy cost, so a GO is only ever a CONDITIONAL GO. The evidence cap
 * applies on top: a weak-evidence run can be talked down but never up. NO_GO is
 * not capped by thin-but-sufficient evidence — "the numbers do not work" needs
 * no extra evidence — but when the evidence is INSUFFICIENT, even a NO_GO is
 * withdrawn: a refusal is still a judgement, and "we cannot tell" is the truth.
 */
export function verdictFromScore(total: number, opts: { rentMissing: boolean } & VerdictCapInput): Verdict {
  const cap = verdictCap(opts);
  if (cap === 'INSUFFICIENT_DATA') return cap;
  const t = verdictThresholds();
  let v: Verdict = total >= t.go ? 'GO' : total >= t.conditional ? 'CONDITIONAL_GO' : 'NO_GO';
  if (opts.rentMissing && v === 'GO') v = 'CONDITIONAL_GO';
  return VERDICT_RANK[v] > VERDICT_RANK[cap] ? cap : v;
}

/** The printed rule, generated from the ONE threshold set in defaults.yaml. */
export function verdictRuleText(lang: Locale): string {
  return verdictRuleTextFor(verdictThresholds(), lang);
}

/**
 * Derive THE conclusion from a report model. Pure: no I/O, no randomness, no
 * LLM. Everything a customer reads as a "conclusion" on either surface comes
 * from this object.
 */
export function conclusionFromModel(model: ReportModel): Conclusion {
  const f = model.finance;
  const rent_excluded = f.rent_excluded === true || f.fixed_cost.rent == null;
  const overall = round1(model.score.total);
  const fc = f.fixed_cost;
  const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const scenarios: ConclusionScenario[] = f.scenarios.map((s) => ({
    id: s.id,
    monthly_revenue: Math.round(s.monthly_revenue),
    vs_breakeven: s.vs_breakeven ?? null,
  }));
  return {
    snapshot_id: snapshotIdFor(model.meta.report_id, model.meta.generated_at),
    data_as_of: model.meta.data_as_of,
    overall,
    verdict: verdictFromScore(overall, {
      rentMissing: rent_excluded,
      // v4 §1.2: the conclusion is the one place that sees both the score and the
      // evidence behind it, so this is where the evidence gate belongs.
      completeness: model.confidence?.total ?? null,
      poolTruncated: model.competitors?.pool_truncated === true,
      coreSourceDegraded: model.competitors?.guard_passed === false,
      poolQuality: model.confidence?.components?.competitors?.quality ?? null,
      inputPendingConfirmation: model.input_sanity?.some((f) => f.blocks_scoring && !f.confirmed) === true,
      scoredWeight: model.score.scored_weight ?? null,
    }),
    dimensions: model.score.dimensions.map((d) => ({ id: d.id, score: d.score, weight: d.weight, weighted: d.weighted, scored: d.scored !== false })),
    scored_weight: model.score.scored_weight ?? 100,
    breakeven_monthly: f.breakeven_monthly ?? null,
    safety_monthly: f.safety_monthly ?? null,
    rent_excluded,
    occupancy_cost_ratio: f.occupancy_cost_ratio ?? null,
    fixed_cost: {
      rent: fc.rent ?? null,
      labor: n(fc.labor),
      utilities: n(fc.utilities),
      insurance: n(fc.insurance),
      pos: n(fc.pos),
      marketing: n(fc.marketing),
      misc: n(fc.misc),
      total: n(fc.total),
    },
    scenarios,
    data_confidence_pct: Math.round(model.confidence.total),
    basis: f.revenue_basis ?? 'seats_turns',
  };
}

/**
 * The 临时方案 guard lives in ./reconcile (structural, so the model schema can run
 * it on every parse without an import cycle) and is re-exported here — the
 * conclusion module stays the single entry point for consumers.
 */
export { reconcileModelToConclusion } from './reconcile';

/**
 * The conclusion as HARD RULES for the drafting prompt (§4.1 requirement 3).
 *
 * The LLM keeps writing prose only: these anchors tell it the score, the verdict,
 * the break-even and the scenarios are already decided, so the paragraph next to
 * the number cannot say "可做" while the badge says "有条件可做".
 */
export function formatConclusionForAnchors(c: Conclusion, lang: Locale): string {
  const usd = (v: number | null) => (v == null ? '—' : `$${v.toLocaleString('en-US')}`);
  const base = baseRevenueOf(c);
  const occ = occupancyCostPct(c);
  const dims = c.dimensions.map((d) => `${dimensionLabel(d.id, lang)} ${d.score}×${d.weight}%`).join(' · ');
  // §4.4 P1-e: ONE competitive-strength number for the radar, the dashboard tile and the decision matrix.
  const comp = c.dimensions.find((d) => d.id === 'competitive_position');
  const verdict = VERDICT_COPY[c.verdict][lang].badge;
  const rentLine = c.rent_excluded
    ? pick(lang, {
        en: 'NO rent was provided: the break-even EXCLUDES rent and no rent figure may be invented anywhere in the prose.',
        zh: '用户未提供租金：保本线不含租金，正文任何位置都不得编造租金数字。',
        es: 'NO se proporcionó renta: el punto de equilibrio EXCLUYE la renta y el texto no puede inventar ninguna cifra de renta.',
      })
    : `${pick(lang, { en: 'Monthly rent', zh: '月租金', es: 'Renta mensual' })}: ${usd(c.fixed_cost.rent)}`;

  const head = pick(lang, {
    en: '[SINGLE SOURCE OF TRUTH — THE CONCLUSION (§4.1 P0-A). These figures are already final and are printed on BOTH the web report and the 360° PDF. Write prose around them; NEVER restate, re-round or contradict them.]',
    zh: '【唯一结论源——已定稿数字（§4.1 P0-A）。以下数字已冻结，网页版与 360° PDF 打印的都是它们。你只写文字说明，禁止重算、改写、四舍五入或与之矛盾。】',
    es: '[FUENTE ÚNICA DE VERDAD — LA CONCLUSIÓN (§4.1 P0-A). Estas cifras ya son definitivas y se imprimen en el informe web Y en el PDF 360°. Escribe el texto alrededor de ellas; NUNCA las recalcules ni las contradigas.]',
  });
  const rules = pick(lang, {
    en: [
      `- [HARD RULE A] Overall score = ${c.overall}/100 and the verdict = ${verdict}. ${verdictRuleText('en')}`,
      `- [HARD RULE B] Break-even = ${usd(c.breakeven_monthly)}/mo; safe revenue = ${usd(c.safety_monthly)}/mo.`,
      `- [HARD RULE C] Monthly revenue scenarios: ${c.scenarios.map((s) => `${s.id} ${usd(s.monthly_revenue)}`).join('; ')} (base ${usd(base)}). ${BASIS_TEXT[c.basis].en}`,
      `- [HARD RULE D] Fixed cost/mo: labor ${usd(c.fixed_cost.labor)}, utilities ${usd(c.fixed_cost.utilities)}, insurance ${usd(c.fixed_cost.insurance)}, POS ${usd(c.fixed_cost.pos)}, marketing ${usd(c.fixed_cost.marketing)}, misc ${usd(c.fixed_cost.misc)}, total ${usd(c.fixed_cost.total)}. ${rentLine}`,
      `- [HARD RULE E] Occupancy cost = ${occ == null ? 'not computable (no rent)' : `${occ}%`}; data confidence = ${c.data_confidence_pct}% — use these exact values, no second set.`,
      `- [HARD RULE F] The six scored dimensions are ${dims}. Do not invent other dimension scores.`,
      `- [HARD RULE G] Competitive strength / competition intensity = ${comp ? comp.score : '—'} — the ONE number for the radar, dashboard.competition_intensity and the decision matrix. Never write a second one.`,
      `- Snapshot ${c.snapshot_id}, data as of ${c.data_as_of}.`,
    ].join('\n'),
    zh: [
      `- 【硬约束 A】综合分 = ${c.overall}/100，结论 = ${verdict}。${verdictRuleText('zh')}`,
      `- 【硬约束 B】保本营收 = ${usd(c.breakeven_monthly)}/月；安全营收 = ${usd(c.safety_monthly)}/月。`,
      `- 【硬约束 C】月营收情景：${c.scenarios.map((s) => `${s.id} ${usd(s.monthly_revenue)}`).join('；')}（基准 ${usd(base)}）。${BASIS_TEXT[c.basis].zh}`,
      `- 【硬约束 D】月固定成本：人工 ${usd(c.fixed_cost.labor)}、水电 ${usd(c.fixed_cost.utilities)}、保险 ${usd(c.fixed_cost.insurance)}、POS ${usd(c.fixed_cost.pos)}、营销 ${usd(c.fixed_cost.marketing)}、杂项 ${usd(c.fixed_cost.misc)}、合计 ${usd(c.fixed_cost.total)}。${rentLine}`,
      `- 【硬约束 E】占用成本 = ${occ == null ? '无法计算（未提供租金）' : `${occ}%`}；数据置信度 = ${c.data_confidence_pct}%——只能用这两个数字，不得另给一套。`,
      `- 【硬约束 F】六个维度得分为 ${dims}，不得自行发明其他维度或分数。`,
      `- 【硬约束 G】竞争强度 = ${comp ? comp.score : '—'}——多维评分、关键指标与决策矩阵用的都是这一个数字，禁止再写第二个。`,
      `- 结论快照 ${c.snapshot_id}，数据截至 ${c.data_as_of}。`,
    ].join('\n'),
    es: [
      `- [REGLA ESTRICTA A] Puntuación global = ${c.overall}/100 y veredicto = ${verdict}. ${verdictRuleText('es')}`,
      `- [REGLA ESTRICTA B] Punto de equilibrio = ${usd(c.breakeven_monthly)}/mes; ingresos seguros = ${usd(c.safety_monthly)}/mes.`,
      `- [REGLA ESTRICTA C] Escenarios de ingresos mensuales: ${c.scenarios.map((s) => `${s.id} ${usd(s.monthly_revenue)}`).join('; ')} (base ${usd(base)}). ${BASIS_TEXT[c.basis].es}`,
      `- [REGLA ESTRICTA D] Costos fijos/mes: mano de obra ${usd(c.fixed_cost.labor)}, servicios ${usd(c.fixed_cost.utilities)}, seguros ${usd(c.fixed_cost.insurance)}, POS ${usd(c.fixed_cost.pos)}, marketing ${usd(c.fixed_cost.marketing)}, varios ${usd(c.fixed_cost.misc)}, total ${usd(c.fixed_cost.total)}. ${rentLine}`,
      `- [REGLA ESTRICTA E] Costo de ocupación = ${occ == null ? 'no calculable (sin renta)' : `${occ}%`}; confianza de los datos = ${c.data_confidence_pct}% — use exactamente estos valores.`,
      `- [REGLA ESTRICTA F] Las seis dimensiones puntuadas son ${dims}. No invente otras.`,
      `- [REGLA ESTRICTA G] Intensidad competitiva = ${comp ? comp.score : '—'}: el ÚNICO número para el radar, dashboard.competition_intensity y la matriz de decisión.`,
      `- Snapshot ${c.snapshot_id}, datos al ${c.data_as_of}.`,
    ].join('\n'),
  });
  return `\n\n${head}\n${rules}\n`;
}

const BASIS_TEXT: Record<Conclusion['basis'], Record<Locale, string>> = {
  seats_turns: {
    en: 'Basis: seats × turns × ticket.',
    zh: '口径：座位数 × 翻台 × 客单价。',
    es: 'Base: asientos × rotaciones × ticket.',
  },
  demand_capture: {
    en: 'Basis: modelled captured demand (no seats or floor area were provided).',
    zh: '口径：模型捕获需求（未提供座位数或面积）。',
    es: 'Base: demanda captada modelada (sin asientos ni superficie).',
  },
};
