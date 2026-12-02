/**
 * v4 §2.7 决策稳健性引擎 (Decision Robustness · red-team review).
 *
 * A consulting-grade verdict says three more things than "GO / NO GO":
 *
 *   1. Does the verdict survive a different weighting of the six dimensions?
 *      (scorecard weight sensitivity — the reader should see that the answer is
 *      not an artefact of our 25/15/20/15/15/10 split)
 *   2. What would overturn it? For each decision driver — captured demand, rent,
 *      the non-rent fixed cost — the value at which the verdict falls one tier
 *      and the value at which it rises one tier, with an evidence grade so the
 *      reader knows which of those numbers is a fact and which is a model.
 *   3. What happens under stress: revenue −10/−20/−30 %, food cost +3 pt,
 *      labour +10 %, rent +10 % — monthly operating profit and whether the base
 *      scenario still covers break-even; the minimum orders a day the site needs
 *      and the cash reserve that carries the fixed cost.
 *
 * Everything here is arithmetic on fields the model already carries: the stored
 * dimension scores, the finance model and the evidence gate. Perturbations are
 * applied as deltas on the two dimensions that read the perturbed number
 * (demand coverage, financial viability), so the unperturbed case reproduces
 * the stored total exactly. No new data source, no model, no literal constant
 * outside defaults.yaml `robustness`.
 */
import { getDefaults } from '../params';
import type { ReportModel } from '../model/schema';
import type { Verdict } from '../conclusion/schema';
import { verdictCap, verdictFromScore, type VerdictCapInput } from '../conclusion/conclusion';
import { scoreDemandCoverage, scoreFinancialViability, type ScoreDimensionId } from './cuisine-fit';
import { inputBlocked } from './input-sanity';

export type EvidenceGrade = 'VERIFIED' | 'REPORTED' | 'ESTIMATED' | 'INFERRED' | 'UNKNOWN';
export type SchemeId = 'default' | 'demand_led' | 'finance_led' | 'competition_led' | 'equal';
export type DriverId = 'captured_demand' | 'rent' | 'non_rent_fixed';

export interface RobustnessScheme {
  id: SchemeId;
  weights: Record<ScoreDimensionId, number>;
  total: number;
  verdict: Verdict;
}

export interface FlipPoint {
  /** The driver's value at which the verdict changes tier. */
  value: number;
  /** As a multiple of the current value (1.0 = unchanged). */
  multiple: number;
  verdict: Verdict;
}

export interface FlipDriver {
  id: DriverId;
  grade: EvidenceGrade;
  current: number | null;
  /** The nearest lower-tier verdict and the value that reaches it; null when none inside the scan range or the driver cannot move the verdict. */
  down: FlipPoint | null;
  /** The nearest higher-tier verdict and the value that reaches it; null when the verdict is already at its cap or out of range. */
  up: FlipPoint | null;
}

export type StressId = 'base' | 'revenue_minus_10' | 'revenue_minus_20' | 'revenue_minus_30' | 'cogs_up' | 'labor_up' | 'rent_up';

export interface StressRow {
  id: StressId;
  /** The size of the shock as a fraction (0.1 = 10 %, 0.03 = 3 pt); 0 for the base row. */
  shock: number;
  monthly_revenue: number;
  breakeven_monthly: number;
  monthly_profit: number;
  covers_breakeven: boolean;
}

export interface EvidenceRow {
  id: 'population' | 'competitors' | 'rent' | 'captured_demand' | 'breakeven' | 'verdict';
  grade: EvidenceGrade;
}

export interface DecisionRobustness {
  verdict: Verdict;
  total: number;
  /** The evidence cap the verdict was clamped by (GO when nothing clamps). */
  cap: Verdict;
  completeness: number;
  schemes: RobustnessScheme[];
  /** True when every weighting scheme lands on the same verdict. */
  verdict_stable: boolean;
  stable_count: number;
  scheme_count: number;
  total_min: number;
  total_max: number;
  drivers: FlipDriver[];
  evidence: EvidenceRow[];
  stress: StressRow[];
  /** Orders a day (dine-in covers + delivery) the base scenario needs just to reach break-even. */
  min_orders_day: number | null;
  base_orders_day: number | null;
  reserve_months: number;
  /** reserve_months × the monthly fixed cost the finance model carries (ex-rent when no rent was given). */
  reserve_usd: number | null;
}

const DIMS: ScoreDimensionId[] = ['demand_coverage', 'audience_fit', 'competitive_position', 'access_traffic', 'financial_viability', 'occasion_delivery'];
const VERDICT_RANK: Record<Verdict, number> = { INSUFFICIENT_DATA: -1, NO_GO: 0, CONDITIONAL_GO: 1, GO: 2 };
const round1 = (n: number) => Math.round(n * 10) / 10;
const usd = (n: number) => Math.round(n);

function capInput(m: ReportModel): VerdictCapInput {
  return {
    completeness: m.confidence?.total ?? null,
    poolTruncated: m.competitors?.pool_truncated === true,
    coreSourceDegraded: m.competitors?.guard_passed === false,
    poolQuality: m.confidence?.components?.competitors?.quality ?? null,
    inputPendingConfirmation: m.input_sanity?.some((f) => f.blocks_scoring && !f.confirmed) === true,
    scoredWeight: m.score.scored_weight ?? null,
  };
}

interface Perturbation {
  captured: number | null;
  rent: number | null;
  non_rent_fixed: number;
}

/**
 * Re-score the two finance-reading dimensions for a perturbed input and return
 * the per-dimension scores with the perturbation applied as a delta on the
 * stored score (so the unperturbed case is exactly the stored model).
 */
function dimensionScores(m: ReportModel, base: Perturbation, p: Perturbation, rentMissing: boolean): Record<ScoreDimensionId, number | null> {
  const f = m.finance;
  const cm = f.contribution_margin ?? null;
  const safetyMult = f.breakeven_monthly && f.safety_monthly ? f.safety_monthly / f.breakeven_monthly : 1;
  const be = (q: Perturbation): number | null => (cm == null || cm <= 0 ? f.breakeven_monthly ?? null : Math.round((q.non_rent_fixed + (rentMissing ? 0 : q.rent ?? 0)) / cm));
  const baseRev = f.scenarios.find((s) => s.id === 'base')?.monthly_revenue ?? null;
  const evalAt = (q: Perturbation) => {
    const b = be(q);
    const coverage = q.captured != null && b != null && b > 0 ? q.captured / b : null;
    const occ = !rentMissing && q.rent != null && q.captured != null && q.captured > 0 ? q.rent / q.captured : null;
    const demand = scoreDemandCoverage(coverage).score;
    const fin = scoreFinancialViability(
      { occupancy_cost_ratio: occ, rent: rentMissing ? null : q.rent, breakeven_monthly: b, safety_monthly: b == null ? null : b * safetyMult, base_revenue: baseRev },
      q.captured,
    ).score;
    return { demand, fin };
  };
  const at0 = evalAt(base);
  const at1 = evalAt(p);
  // N/A dimensions (审计 §10) stay N/A under perturbation: null means "carries no weight".
  const out = {} as Record<ScoreDimensionId, number | null>;
  for (const d of m.score.dimensions) out[d.id] = d.scored === false ? null : d.score;
  for (const id of DIMS) if (!(id in out)) out[id] = null;
  const shift = (cur: number | null, a: number | null, b: number | null) => (cur == null || a == null || b == null ? cur : Math.max(0, Math.min(100, round1(cur + (b - a)))));
  out.demand_coverage = shift(out.demand_coverage, at0.demand, at1.demand);
  out.financial_viability = shift(out.financial_viability, at0.fin, at1.fin);
  return out;
}

/** Total renormalised over the scored dimensions — the same rule as engines/cuisine-fit totalScore. */
function totalWith(scores: Record<ScoreDimensionId, number | null>, weights: Record<string, number>): number {
  let t = 0;
  let w = 0;
  for (const id of DIMS) {
    const s = scores[id];
    if (s == null) continue;
    t += s * (weights[id] ?? 0);
    w += weights[id] ?? 0;
  }
  return w > 0 ? round1(t / w) : 0;
}

function evidenceGrades(m: ReportModel, rentMissing: boolean): EvidenceRow[] {
  const q = (k: string) => m.confidence?.components?.[k]?.quality ?? 0;
  const srcOk = (prefix: string) => m.sources.some((s) => s.id.startsWith(prefix) && s.status === 'ok');
  return [
    { id: 'population', grade: q('acs') >= 1 && srcOk('D1') ? 'VERIFIED' : q('acs') > 0 ? 'REPORTED' : 'UNKNOWN' },
    { id: 'competitors', grade: m.competitors.guard_passed && q('competitors') >= 0.5 ? 'VERIFIED' : m.competitors.l1.length > 0 ? 'REPORTED' : 'UNKNOWN' },
    { id: 'rent', grade: rentMissing ? 'UNKNOWN' : 'REPORTED' },
    { id: 'captured_demand', grade: 'ESTIMATED' },
    { id: 'breakeven', grade: 'ESTIMATED' },
    { id: 'verdict', grade: 'INFERRED' },
  ];
}

/** Pure. `null` only when the model has no score to test. */
export function computeDecisionRobustness(m: ReportModel): DecisionRobustness | null {
  if (!m.score?.dimensions?.length || !m.finance) return null;
  const P = getDefaults().robustness;
  const defaultWeights = getDefaults().score.weights as Record<ScoreDimensionId, number>;
  const f = m.finance;
  const rentBlocked = inputBlocked(m.input_sanity ?? [], 'rent_usd');
  const rentMissing = f.rent_excluded === true || f.fixed_cost.rent == null || rentBlocked;
  const rent = rentMissing ? null : f.fixed_cost.rent ?? null;
  const nonRentFixed = Math.max(0, Math.round((f.fixed_cost.total ?? 0) - (rentMissing ? 0 : rent ?? 0)));
  const captured = m.demand.captured_monthly_usd != null && m.demand.captured_monthly_usd > 0 ? m.demand.captured_monthly_usd : null;
  const base: Perturbation = { captured, rent, non_rent_fixed: nonRentFixed };
  const cap = capInput(m);
  const verdictOf = (total: number) => verdictFromScore(total, { rentMissing, ...cap });

  // 1 · weight schemes
  const stored = dimensionScores(m, base, base, rentMissing);
  const schemeList: Array<[SchemeId, Record<string, number>]> = [['default', defaultWeights], ...(Object.entries(P.schemes) as Array<[SchemeId, Record<string, number>]>)];
  const schemes: RobustnessScheme[] = schemeList.map(([id, w]) => {
    const total = id === 'default' ? round1(m.score.total) : totalWith(stored, w);
    return { id, weights: w as Record<ScoreDimensionId, number>, total, verdict: verdictOf(total) };
  });
  const verdict = schemes[0].verdict;
  const stable_count = schemes.filter((s) => s.verdict === verdict).length;
  const totals = schemes.map((s) => s.total);

  // 2 · flip points
  const scan = (id: DriverId, current: number | null, apply: (mult: number) => Perturbation): FlipDriver => {
    const grade: EvidenceGrade = id === 'rent' ? (rentMissing ? 'UNKNOWN' : 'REPORTED') : 'ESTIMATED';
    if (current == null || current <= 0 || (id === 'rent' && rentMissing)) return { id, grade, current, down: null, up: null };
    const rank0 = VERDICT_RANK[verdict];
    if (rank0 < 0) return { id, grade, current, down: null, up: null };
    const vAt = (mult: number) => verdictOf(totalWith(dimensionScores(m, base, apply(mult), rentMissing), defaultWeights));
    const step = P.scan_step;
    const max = P.scan_max_multiple;
    let down: FlipPoint | null = null;
    let up: FlipPoint | null = null;
    // Demand and rent move the verdict in opposite directions; walk both ways and classify by rank.
    for (let k = 1; k * step <= max; k++) {
      const mult = Math.round(k * step * 1000) / 1000;
      if (mult === 1) continue;
      const v = vAt(mult);
      const r = VERDICT_RANK[v];
      if (r < rank0 && (down == null || Math.abs(mult - 1) < Math.abs(down.multiple - 1))) down = { value: usd(current * mult), multiple: mult, verdict: v };
      if (r > rank0 && (up == null || Math.abs(mult - 1) < Math.abs(up.multiple - 1))) up = { value: usd(current * mult), multiple: mult, verdict: v };
    }
    return { id, grade, current, down, up };
  };
  const drivers: FlipDriver[] = [
    scan('captured_demand', captured, (mult) => ({ ...base, captured: captured == null ? null : captured * mult })),
    scan('rent', rent, (mult) => ({ ...base, rent: rent == null ? null : rent * mult })),
    scan('non_rent_fixed', nonRentFixed, (mult) => ({ ...base, non_rent_fixed: nonRentFixed * mult })),
  ];

  // 3 · stress rows on the base scenario
  const baseScn = f.scenarios.find((s) => s.id === 'base') ?? null;
  const cm = f.contribution_margin ?? null;
  const fixedTotal = f.fixed_cost.total ?? null;
  const stress: StressRow[] = [];
  if (baseScn && cm != null && cm > 0 && fixedTotal != null) {
    const row = (id: StressId, shock: number, rev: number, cmx = cm, fixed = fixedTotal): StressRow => {
      const be = Math.round(fixed / cmx);
      return { id, shock, monthly_revenue: usd(rev), breakeven_monthly: be, monthly_profit: usd(rev * cmx - fixed), covers_breakeven: rev >= be };
    };
    const R = baseScn.monthly_revenue;
    stress.push(row('base', 0, R));
    const dropIds: StressId[] = ['revenue_minus_10', 'revenue_minus_20', 'revenue_minus_30'];
    P.stress_revenue_drops.forEach((d, i) => stress.push(row(dropIds[i] ?? dropIds[dropIds.length - 1], d, R * (1 - d))));
    stress.push(row('cogs_up', P.cogs_up_pt, R, Math.max(0.01, cm - P.cogs_up_pt)));
    stress.push(row('labor_up', P.labor_up, R, cm, fixedTotal + P.labor_up * (f.fixed_cost.labor ?? 0)));
    if (!rentMissing && rent != null) stress.push(row('rent_up', P.rent_up, R, cm, fixedTotal + P.rent_up * rent));
  }
  const min_orders_day = baseScn && f.breakeven_monthly != null && baseScn.monthly_revenue > 0 ? Math.ceil((f.breakeven_monthly / baseScn.monthly_revenue) * baseScn.orders_day) : null;

  return {
    verdict,
    total: round1(m.score.total),
    cap: verdictCap(cap),
    completeness: Math.round(m.confidence?.total ?? 0),
    schemes,
    verdict_stable: stable_count === schemes.length,
    stable_count,
    scheme_count: schemes.length,
    total_min: Math.min(...totals),
    total_max: Math.max(...totals),
    drivers,
    evidence: evidenceGrades(m, rentMissing),
    stress,
    min_orders_day,
    base_orders_day: baseScn ? Math.round(baseScn.orders_day) : null,
    reserve_months: P.reserve_months,
    reserve_usd: fixedTotal == null ? null : usd(fixedTotal * P.reserve_months),
  };
}
