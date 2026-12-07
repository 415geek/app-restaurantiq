/**
 * CuisineFitEngine — THE scoring function (研发提示词 Phase 4.1 / 4.2).
 * Every score displayed anywhere in the report is produced here; there is no
 * second dimension set (intercepts R5).
 */
import { cuisineById, getDefaults, type DaypartId, type Dayparts, type RangeClass } from '../params';
import { verdictFromScore } from '../conclusion/conclusion';
import type { ReportModel } from '../model/schema';
import { OCCUPANCY_TARGET } from './finance';

export type ScoreDimensionId = ReportModel['score']['dimensions'][number]['id'];

/**
 * 审计 Phase 02 §2.3: the transit tier of the access dimension. Heavy rail at
 * the door is 100; a walkable light-rail / streetcar line 80; a rapid or
 * express bus, or heavy rail within 1.5 km, 60; two or more local bus routes
 * 40; otherwise 20. null when nothing could be checked. The old rule knew only
 * BART / Caltrain, so a site on the L Taraval with the 28R at the corner
 * scored like a site with no transit at all.
 */
export function scoreRailAccess(a: ScoreInput['access']): number | null {
  const lr = a.light_rail_walkable ?? null;
  const rb = a.rapid_bus_walkable ?? null;
  const buses = a.bus_routes_walkable ?? null;
  if (a.walkable_rail == null && lr == null && buses == null) return null;
  if (a.walkable_rail) return 100;
  if (lr) return 80;
  if (rb) return 60;
  if (a.nearest_rail_m != null && a.nearest_rail_m <= 1_500) return 60;
  if ((buses ?? 0) >= 2) return 40;
  return 20;
}

/** The access driver line, Chinese; lib/iq/narrative/plain.ts carries the en / es rules for every variant. */
export function railDriverZh(a: ScoreInput['access']): string {
  const heavy = `重轨（BART / Caltrain）步行可达 ${a.walkable_rail == null ? '未获取' : a.walkable_rail ? '是' : '否'}`;
  const checked = (a.light_rail_walkable ?? null) != null || (a.bus_routes_walkable ?? null) != null;
  if (!checked) return `${heavy}；轻轨与公交未检查（站点库仅覆盖旧金山 Muni）`;
  const lr = a.light_rail_walkable ? `是（${a.light_rail_detail ?? ''}）` : '否';
  const rb = a.rapid_bus_walkable ? `是（${a.rapid_bus_detail ?? ''}）` : '否';
  return `${heavy}；轻轨步行可达 ${lr}；快线公交步行可达 ${rb}；公交线路 ${a.bus_routes_walkable ?? 0} 条`;
}

/** Local-transit fields of ScoreInput.access from the model's `access.local_transit` (null → not checked). */
export function accessFromLocalTransit(
  lt: { coverage: 'covered' | 'outside'; routes: Array<{ name: string; kind: string; distance_m: number }> } | null | undefined,
): Pick<ScoreInput['access'], 'light_rail_walkable' | 'light_rail_detail' | 'rapid_bus_walkable' | 'rapid_bus_detail' | 'bus_routes_walkable'> {
  if (!lt || lt.coverage !== 'covered') return { light_rail_walkable: null, light_rail_detail: null, rapid_bus_walkable: null, rapid_bus_detail: null, bus_routes_walkable: null };
  const detail = (rs: Array<{ name: string; distance_m: number }>) => (rs.length ? rs.map((r) => `${r.name} ${r.distance_m} m`).join('、') : null);
  const lr = lt.routes.filter((r) => r.kind === 'light_rail' || r.kind === 'streetcar');
  const rb = lt.routes.filter((r) => r.kind === 'rapid' || r.kind === 'express');
  const buses = lt.routes.filter((r) => r.kind === 'rapid' || r.kind === 'express' || r.kind === 'local');
  return { light_rail_walkable: lr.length > 0, light_rail_detail: detail(lr), rapid_bus_walkable: rb.length > 0, rapid_bus_detail: detail(rb), bus_routes_walkable: buses.length };
}

export interface ScoreInput {
  cuisine: string;
  range_class: RangeClass;
  coverage_ratio: number | null;
  primary_ring: {
    chinese_hh_share: number | null;
    median_income: number | null;
    family_share: number | null;
    hh: number | null;
    area_sq_mi: number | null;
  };
  drive5: { hh: number | null; area_sq_mi: number | null };
  jobs_walk10: number | null;
  competitors: {
    cluster_score: number;
    walk10_l1_l2_count: number;
    avg_rating_l1: number | null;
    closure_rate: number | null;
    l1_delivery_share: number | null;
    /** false when the competitor sources failed the guard: the dimension is N/A, never scored on an empty pool. */
    pool_ok?: boolean;
  };
  access: {
    /** Heavy rail (BART / Caltrain) within the walk radius; null when the station table did not load. */
    walkable_rail: boolean | null;
    nearest_rail_m: number | null;
    max_aadt: number | null;
    parking: { spaces: number | null; source: 'user_input' | 'overture_estimate' | 'none' };
    transit_commute_share: number | null;
    /** 审计 Phase 02: local transit. null / undefined = not checked (outside the Muni stop table), never "none". */
    light_rail_walkable?: boolean | null;
    /** e.g. "L 31 m" — the lines and their nearest-stop distances, for the driver text. */
    light_rail_detail?: string | null;
    rapid_bus_walkable?: boolean | null;
    rapid_bus_detail?: string | null;
    /** Bus routes (rapid + express + local) with a stop inside the walk radius. */
    bus_routes_walkable?: number | null;
  };
  finance: {
    occupancy_cost_ratio: number | null;
    rent: number | null;
    breakeven_monthly: number | null;
    safety_monthly: number | null;
    base_revenue: number | null;
    /** 审计 §3.1: the registry rent ceiling (finance.max_rent_for_10pct_usd); conditions quote it, never recompute it. */
    max_rent_for_10pct_usd?: number | null;
    rent_target_ratio?: number | null;
  };
  demand: {
    captured_monthly_usd: number | null;
    lunch_usd: number | null;
    dinner_usd: number | null;
    /** §4.3 modelled daypart mix; `[]` when the model predates the four-daypart split. */
    dayparts?: Array<{ id: DaypartId; share: number; monthly_usd: number }>;
  };
}

/**
 * §4.3: a concept is "lunch-dependent" when its own taxonomy table puts at least
 * this much of the day in 午市. Below it the 午市 set-menu + delivery advice is
 * simply wrong for the format (an egg-tart bakery sells 25 % at lunch and 65 %
 * outside it), so the trigger is never allowed to fire.
 */
export const LUNCH_DEPENDENT_SHARE = 0.25;

/** Modelled share of the day that lands in one daypart; null when the model carries no daypart split. */
export function modelledDaypartShare(demand: ScoreInput['demand'], id: DaypartId): number | null {
  const dp = demand.dayparts ?? [];
  const hit = dp.find((x) => x.id === id);
  if (hit) return hit.share;
  // Pre-§4.3 fallback: only 午市 / 晚市 existed, so a lunch share can still be recovered.
  const l = demand.lunch_usd;
  const d = demand.dinner_usd;
  if (id === 'lunch' && l != null && d != null && l + d > 0) return l / (l + d);
  return null;
}

/** The daypart the concept sells most of — the one its advice must be written for. */
export function dominantDaypart(p: Dayparts): DaypartId {
  return (['breakfast', 'lunch', 'afternoon', 'dinner'] as DaypartId[]).reduce((a, b) => (p[b] > p[a] ? b : a));
}

const LABELS: Record<ScoreDimensionId, { zh: string; en: string }> = {
  demand_coverage: { zh: '需求覆盖', en: 'Demand Coverage' },
  audience_fit: { zh: '客群匹配', en: 'Audience Fit' },
  competitive_position: { zh: '竞争态势', en: 'Competitive Position' },
  access_traffic: { zh: '可达与流量', en: 'Access & Traffic' },
  financial_viability: { zh: '财务可行', en: 'Financial Viability' },
  occasion_delivery: { zh: '场景与外卖', en: 'Occasion & Delivery' },
};

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const lin = (x: number, x0: number, x1: number) => clamp(((x - x0) / (x1 - x0)) * 100);
function bandScore(bands: Array<[number, number, number]>, x: number): number {
  for (const [lo, hi, s] of bands) if (x >= lo && x < hi) return s;
  return bands[bands.length - 1][2];
}
function avg(xs: Array<number | null>): number | null {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

const PRICE_TIER_INCOME: Record<string, number> = { $: 60_000, $$: 90_000, $$$: 120_000, $$$$: 160_000 };

/**
 * One dimension row with the weight from params and the rounded weighted score.
 * 审计 §10: `score: null` means the inputs were missing — the row is N/A
 * (`scored: false`, weighted 0) and carries no weight in the total. It is never
 * a neutral 50 that silently pulls a verdict toward the middle.
 */
export function dimensionRow(id: ScoreDimensionId, score: number | null, drivers: string[]): ReportModel['score']['dimensions'][number] {
  const weight = getDefaults().score.weights[id];
  if (score == null) return { id, label_zh: LABELS[id].zh, label_en: LABELS[id].en, score: 0, weight, weighted: 0, drivers, scored: false };
  const s = Math.round(clamp(score) * 10) / 10;
  return { id, label_zh: LABELS[id].zh, label_en: LABELS[id].en, score: s, weight, weighted: Math.round(((s * weight) / 100) * 100) / 100, drivers, scored: true };
}

/** 1 需求覆盖 — banded on coverage_ratio; N/A when it cannot be computed. */
export function scoreDemandCoverage(coverage_ratio: number | null): { score: number | null; drivers: string[] } {
  if (coverage_ratio == null) return { score: null, drivers: ['coverage_ratio 未知（需求或保本线缺失）→ 未评估'] };
  return { score: bandScore(getDefaults().score.coverage_bands as Array<[number, number, number]>, coverage_ratio), drivers: [`coverage_ratio=${coverage_ratio.toFixed(2)}`] };
}

/**
 * 5 财务可行 — occupancy-cost bands ± the captured-vs-safety adjustment. With no
 * rent provided there is nothing to band and the ex-rent break-even must not
 * earn or lose points, so the dimension is a flat neutral 50 that says why.
 */
export function scoreFinancialViability(f: ScoreInput['finance'], captured_monthly_usd: number | null): { score: number | null; drivers: string[] } {
  if (f.rent == null) return { score: null, drivers: ['租金未提供 → 财务维度未评估'] };
  let occ = f.occupancy_cost_ratio;
  let occNote = '占用成本比 = 租金 ÷ 捕获营收';
  if (occ == null && f.base_revenue) {
    occ = f.rent / f.base_revenue;
    occNote = '占用成本比 = 租金 ÷ 基准情景营收（捕获需求缺失）';
  }
  let fin = occ == null ? 50 : bandScore(getDefaults().finance.occupancy_cost_bands as Array<[number, number, number]>, occ);
  const drivers = [occ == null ? '占用成本比未知' : `${occNote}：${(occ * 100).toFixed(1)}%`];
  const cap = captured_monthly_usd;
  if (cap != null && f.safety_monthly != null && cap >= f.safety_monthly) {
    fin += 10;
    drivers.push('捕获营收 ≥ 安全线 +10');
  } else if (cap != null && f.breakeven_monthly != null && cap < f.breakeven_monthly) {
    fin -= 10;
    drivers.push('捕获营收 < 保本线 −10');
  }
  return { score: fin, drivers };
}

export function scoreDimensions(input: ScoreInput): ReportModel['score']['dimensions'] {
  const d = getDefaults().score;
  const cu = cuisineById(input.cuisine);
  const dims: ReportModel['score']['dimensions'] = [];
  const push = (id: ScoreDimensionId, score: number | null, drivers: string[]) => dims.push(dimensionRow(id, score, drivers));

  // 1 需求覆盖
  const cov = scoreDemandCoverage(input.coverage_ratio);
  push('demand_coverage', cov.score, cov.drivers);

  // 2 客群匹配 — a 中餐 concept is scored on the Chinese-speaking share of the primary ring; a
  // general-audience concept (烘焙 / 饮品 / 西餐 / 其他亚洲餐, §4.1) draws on every household, so
  // the first component is household density instead (500–3,000 hh / sq mi in the primary ring).
  const general = cu.audience === 'general';
  const thr = d.audience_thresholds[input.range_class];
  const share = input.primary_ring.chinese_hh_share;
  const primaryDensity = input.primary_ring.hh != null && input.primary_ring.area_sq_mi ? input.primary_ring.hh / input.primary_ring.area_sq_mi : null;
  const sShare = general ? (primaryDensity == null ? null : lin(primaryDensity, 500, 3_000)) : share == null ? null : clamp((share / thr / 1.5) * 100);
  const ideal = PRICE_TIER_INCOME[cu.price_tier] ?? 90_000;
  const inc = input.primary_ring.median_income;
  const sIncome = inc == null ? null : clamp((inc / ideal / 1.3) * 100);
  const sStructure =
    input.range_class === 'everyday'
      ? input.jobs_walk10 == null
        ? null
        : lin(input.jobs_walk10, 0, 6_000)
      : input.primary_ring.family_share == null
        ? null
        : lin(input.primary_ring.family_share, 0.1, 0.35);
  push('audience_fit', avg([sShare, sIncome, sStructure]), [
    general
      ? `大众客群业态：主商圈户密度 ${primaryDensity == null ? '未获取' : Math.round(primaryDensity) + ' 户/平方英里'}（不按中文家庭占比评分）`
      : `中文家庭占比 ${share == null ? '未获取' : (share * 100).toFixed(1) + '%'} vs 阈值 ${(thr * 100).toFixed(0)}%（${input.range_class}）`,
    `收入中位 ${inc == null ? '未获取' : '$' + Math.round(inc).toLocaleString()} vs 价位 ${cu.price_tier} 理想 ≥ $${ideal.toLocaleString()}`,
    input.range_class === 'everyday' ? `walk10 岗位 ${input.jobs_walk10 ?? '未获取'}` : `有孩家庭占比 ${input.primary_ring.family_share == null ? '未获取' : (input.primary_ring.family_share * 100).toFixed(0) + '%'}`,
  ]);

  // 3 竞争态势 — N/A when the competitor sources failed the guard (审计 §10: a
  // competitive score of 80 on zero competitor data quality is not a score).
  if (input.competitors.pool_ok === false) {
    push('competitive_position', null, ['竞品数据源不可用 → 竞争维度未评估']);
  } else {
  let comp = input.competitors.cluster_score;
  const drivers3 = [general ? `集聚分 ${comp}（walk10 内同类目门店 ${input.competitors.walk10_l1_l2_count} 家）` : `集聚分 ${comp}（walk10 内 L1+L2 ${input.competitors.walk10_l1_l2_count} 家）`];
  const r = input.competitors.avg_rating_l1;
  if (r != null && r < d.quality_gap.low_rating) {
    comp += d.quality_gap.bonus;
    drivers3.push(`L1 均分 ${r} < ${d.quality_gap.low_rating} → 品质机会 +${d.quality_gap.bonus}`);
  } else if (r != null && r > d.quality_gap.high_rating) {
    comp -= d.quality_gap.bonus;
    drivers3.push(`L1 均分 ${r} > ${d.quality_gap.high_rating} → 高门槛 −${d.quality_gap.bonus}`);
  }
  if (input.competitors.closure_rate != null && input.competitors.closure_rate > d.closure_penalty.threshold) {
    comp -= d.closure_penalty.penalty;
    drivers3.push(`关店率 ${(input.competitors.closure_rate * 100).toFixed(0)}% > ${d.closure_penalty.threshold * 100}% → −${d.closure_penalty.penalty}`);
  }
  push('competitive_position', comp, drivers3);
  }

  // 4 可达与流量
  const a = input.access;
  const sJobs = input.jobs_walk10 == null ? null : lin(input.jobs_walk10, 0, 8_000);
  const sRail = scoreRailAccess(a);
  const sAadt = a.max_aadt == null ? null : lin(a.max_aadt, 5_000, 30_000);
  const sPark = a.parking.source === 'user_input' ? (a.parking.spaces ?? 0) >= 20 ? 100 : lin(a.parking.spaces ?? 0, 0, 20) : a.parking.source === 'overture_estimate' ? 60 : 40;
  const sTransit = a.transit_commute_share == null ? null : lin(a.transit_commute_share, 0, 0.3);
  push('access_traffic', avg([sJobs, sRail, sAadt, sPark, sTransit]), [
    `walk10 岗位 ${input.jobs_walk10 ?? '未获取'}`,
    railDriverZh(a),
    `AADT ${a.max_aadt ?? '未获取'}`,
    `停车 ${a.parking.spaces ?? '—'}（${a.parking.source}）`,
  ]);

  // 5 财务可行
  const fin = scoreFinancialViability(input.finance, input.demand.captured_monthly_usd);
  push('financial_viability', fin.score, fin.drivers);

  // 6 场景与外卖 — §4.3 daypart 按业态取值: the concept's own daypart table says which
  // hours it lives on, and the site is scored on what supplies THOSE hours. 午市 is
  // supplied by the walk10 workplace pool; 早市 / 午后 / 晚市 by residents and passers-by.
  // A bakery is therefore never marked down for selling only 10 % of its day at dinner.
  const profile = cu.dayparts;
  const hhDensity = input.drive5.hh != null && input.drive5.area_sq_mi ? input.drive5.hh / input.drive5.area_sq_mi : null;
  const sDensity = hhDensity == null ? null : lin(hhDensity, 500, 3_000);
  const jobsSupport = input.jobs_walk10 == null ? null : lin(input.jobs_walk10, 0, 6_000);
  const residentSupport = sDensity;
  const sDaypart =
    jobsSupport == null && residentSupport == null
      ? null
      : profile.lunch * (jobsSupport ?? residentSupport ?? 50) + (1 - profile.lunch) * (residentSupport ?? jobsSupport ?? 50);
  const sDelivery = input.competitors.l1_delivery_share == null ? 60 : lin(input.competitors.l1_delivery_share, 0, 0.8);
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  push('occasion_delivery', avg([sDaypart, sDensity, sDelivery]), [
    `业态时段分布 早市 ${pct(profile.breakfast)} / 午市 ${pct(profile.lunch)} / 午后 ${pct(profile.afternoon)} / 晚市 ${pct(profile.dinner)}：午市看 walk10 岗位 ${input.jobs_walk10 ?? '未获取'}，其余时段看居民与过路客`,
    `drive5 户密度 ${hhDensity == null ? '未获取' : Math.round(hhDensity) + ' 户/平方英里'}`,
    `L1 提供外卖比例 ${input.competitors.l1_delivery_share == null ? '未获取（中性）' : (input.competitors.l1_delivery_share * 100).toFixed(0) + '%'}`,
  ]);

  return dims;
}

/**
 * Verdict from the total score. §4.5 单一结论源: the thresholds and the rule live
 * once, in `lib/iq/conclusion/conclusion.ts` (fed by `defaults.yaml` → `verdict`);
 * this is the thin engine-side call site, never a second threshold table.
 */
export function verdictFor(total: number, rentMissing = false): ReportModel['score']['verdict'] {
  return verdictFromScore(total, { rentMissing });
}

/** The condition every no-rent report carries first: add the rent, regenerate, and here is the (registry) ceiling. */
export function rentNotProvidedCondition(ceiling: number | null, targetRatio = OCCUPANCY_TARGET): ReportModel['score']['conditions'][number] {
  const cap = ceiling;
  const usd = cap == null ? null : `$${cap.toLocaleString()}`;
  const pct = `${Math.round(targetRatio * 100)}%`;
  return {
    dimension: 'financial_viability',
    value: cap,
    text_zh: `补充实际月租后重新生成：本报告未假设任何租金，保本线不含租金${usd ? `；按保守情景与 ${pct} 占用成本，月租上限约 ${usd}` : ''}`,
    text_en: `Add the actual monthly rent and regenerate: this report assumes no rent, the break-even excludes rent${usd ? `; on the conservative scenario at ${pct} occupancy cost the rent ceiling is about ${usd}` : ''}`,
  };
}

/**
 * §4.3: the 场景与外卖 condition, written for the daypart the concept actually sells in.
 *
 * The 「午市偏弱：≤ $18 套餐 + 2 个外卖平台」 advice may fire ONLY when
 *   (a) the concept's own 午市 share is ≥ 25 % — it is a lunch business at all — AND
 *   (b) 午市 outweighs the concept's own 早市 + 午后 — lunch is where the format actually lives — AND
 *   (c) the modelled 午市 capture share is below that own share — this site under-delivers it.
 * An egg-tart bakery (35 / 25 / 30 / 10) fails (b) — 25 % vs 65 % — so it always gets
 * morning / afternoon advice; a 茶餐厅 (15 / 40 / 15 / 30) passes (a) and (b) and can get it.
 */
export function daypartCondition(input: ScoreInput): ReportModel['score']['conditions'][number] {
  const profile = cuisineById(input.cuisine).dayparts;
  const modelledLunch = modelledDaypartShare(input.demand, 'lunch');
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const dim = 'occasion_delivery';

  const lunchLed = profile.lunch >= LUNCH_DEPENDENT_SHARE && profile.lunch >= profile.breakfast + profile.afternoon;
  if (lunchLed && modelledLunch != null && modelledLunch < profile.lunch) {
    return {
      dimension: dim,
      value: Math.round(modelledLunch * 100) / 100,
      text_zh: `午市偏弱：该业态午市应占 ${pct(profile.lunch)}，模型只捕获到 ${pct(modelledLunch)}——设计 ≤ $18 套餐并接入 2 个外卖平台补足场景`,
      text_en: `Weak lunch: this format should do ${pct(profile.lunch)} of its day at lunch but the model captures only ${pct(modelledLunch)} — add a ≤ $18 set menu and two delivery platforms`,
    };
  }

  const dominant = dominantDaypart(profile);
  const morning = profile.breakfast + profile.afternoon;
  if (dominant === 'breakfast' || dominant === 'afternoon' || morning >= 0.5) {
    return {
      dimension: dim,
      value: Math.round(morning * 100) / 100,
      text_zh: `主力时段在早市与午后（合计 ${pct(morning)}）：把出炉与备货排在 7:00–10:00 与 14:00–16:00，做周末上午的采买高峰与整盒预订 / 外带，不要按午市套餐设计`,
      text_en: `The day is front-loaded: mornings plus the afternoon are ${pct(morning)} of sales — time baking and restocking for 7:00–10:00 and 14:00–16:00, and build the weekend-morning buying peak with whole-box pre-orders and takeaway, not a lunch set menu`,
    };
  }
  if (dominant === 'dinner') {
    return {
      dimension: dim,
      value: Math.round(profile.dinner * 100) / 100,
      text_zh: `主力时段在晚市（占 ${pct(profile.dinner)}）：把人手与备货压在晚市与周末，晚市翻台与等位管理决定营收，午市不必强开`,
      text_en: `The day is dinner-led (${pct(profile.dinner)} of sales): staff and prep for the evening and weekends — evening turns and wait-list management drive revenue; there is no need to force a lunch service`,
    };
  }
  return {
    dimension: dim,
    value: Math.round(profile.lunch * 100) / 100,
    text_zh: `午市已是主力时段（占 ${pct(profile.lunch)}）：维持出餐速度与套餐结构，外卖用于填补午后与晚市的空档`,
    text_en: `Lunch is already the main daypart (${pct(profile.lunch)} of sales): protect ticket times and the set-menu structure, and use delivery to fill the afternoon and evening gaps`,
  };
}

/** Σ weight of the scored dimensions (0–100). */
export function scoredWeight(dims: ReportModel['score']['dimensions']): number {
  return dims.filter((d) => d.scored !== false).reduce((s, d) => s + d.weight, 0);
}

/**
 * 审计 §10: the total is renormalised over the dimensions that could be scored;
 * N/A dimensions neither add nor dilute. The scored weight is published next to
 * the total, and the verdict gate refuses to issue a verdict below 60 of it.
 */
export function totalScore(dims: ReportModel['score']['dimensions']): number {
  const weightSum = dims.reduce((s, d) => s + d.weight, 0);
  if (Math.round(weightSum) !== 100) throw new Error(`score weights must sum to 100, got ${weightSum}`);
  const sw = scoredWeight(dims);
  if (sw <= 0) return 0;
  return Math.round((dims.filter((d) => d.scored !== false).reduce((s, d) => s + d.score * d.weight, 0) / sw) * 10) / 10;
}

/**
 * Two conditions, from the two weakest dimensions, with numbers back-solved from
 * the model. When no rent was provided the rent condition always takes the first
 * slot (the neutral, uninformative financial dimension is never picked as
 * "weakest") and the weakest remaining dimension takes the second.
 */
export function buildConditions(dims: ReportModel['score']['dimensions'], input: ScoreInput): ReportModel['score']['conditions'] {
  const general = cuisineById(input.cuisine).audience === 'general';
  const rentMissing = input.finance.rent == null;
  // N/A dimensions are not "weak" — they are unknown; conditions come from scored dimensions only.
  const pool = (rentMissing ? dims.filter((d) => d.id !== 'financial_viability') : dims).filter((d) => d.scored !== false);
  const weakest = [...pool].sort((a, b) => a.score - b.score).slice(0, rentMissing ? 1 : 2);
  const out: ReportModel['score']['conditions'] = [];
  const cap = input.demand.captured_monthly_usd;
  // 审计 §3.1: the ceiling quoted here is the registry number, never a second formula.
  const ceiling = input.finance.max_rent_for_10pct_usd ?? null;
  const targetRatio = input.finance.rent_target_ratio ?? OCCUPANCY_TARGET;
  const pctLabel = `${Math.round(targetRatio * 100)}%`;
  if (rentMissing) out.push(rentNotProvidedCondition(ceiling, targetRatio));
  for (const w of weakest) {
    switch (w.id) {
      case 'financial_viability': {
        const target = ceiling;
        out.push({ dimension: w.id, value: target, text_zh: target != null ? `租金需谈至 ≤ $${target.toLocaleString()}/月（保守情景 × ${pctLabel} 占用成本）` : '补充租金与面积后重新评估占用成本比', text_en: target != null ? `Negotiate rent to ≤ $${target.toLocaleString()}/mo (conservative scenario × ${pctLabel} occupancy cost)` : 'Provide rent and sqft to evaluate occupancy cost' });
        break;
      }
      case 'demand_coverage': {
        const gap = cap != null && input.finance.breakeven_monthly != null ? Math.max(0, Math.round(input.finance.breakeven_monthly - cap)) : null;
        out.push({ dimension: w.id, value: gap, text_zh: gap != null ? `模型捕获需求距保本线尚差 $${gap.toLocaleString()}/月，需靠午市套餐 / 外卖 / 宴席补足` : '需求覆盖比无法计算：补充竞品或人口数据', text_en: gap != null ? `Captured demand is $${gap.toLocaleString()}/mo short of break-even; close it with lunch sets / delivery / banquets` : 'Coverage ratio unavailable: competitor or demographic data missing' });
        break;
      }
      case 'audience_fit': {
        if (general) {
          const density = input.primary_ring.hh != null && input.primary_ring.area_sq_mi ? Math.round(input.primary_ring.hh / input.primary_ring.area_sq_mi) : null;
          out.push({ dimension: w.id, value: density, text_zh: `主商圈户密度 ${density == null ? '未获取' : density + ' 户/平方英里'}，大众客群业态需靠日间上班人群与外卖补足客群`, text_en: `Household density ${density == null ? 'n/a' : density.toLocaleString() + ' per sq mi'} in the primary trade area: a general-audience concept must lean on daytime workers and delivery` });
          break;
        }
        const thr = getDefaults().score.audience_thresholds[input.range_class];
        const share = input.primary_ring.chinese_hh_share;
        out.push({ dimension: w.id, value: thr, text_zh: `主商圈中文家庭占比 ${share == null ? '未获取' : (share * 100).toFixed(1) + '%'}，${input.range_class} 类菜系阈值 ${(thr * 100).toFixed(0)}%：需面向非华裔客群设计菜单或改选替代菜系`, text_en: `Chinese-speaking share ${share == null ? 'n/a' : (share * 100).toFixed(1) + '%'} vs ${(thr * 100).toFixed(0)}% threshold for a ${input.range_class} cuisine: design for non-Chinese guests or pick an alternative cuisine` });
        break;
      }
      case 'competitive_position': {
        const n = input.competitors.walk10_l1_l2_count;
        const cold = n === 0;
        out.push({
          dimension: w.id,
          value: n,
          text_zh: general
            ? `步行 10 分钟内同类目门店 ${n} 家：${cold ? '冷启动，需自带流量（预算 ≥ 3 个月营销）' : '需明确价格 × 体验差异化，避免正面价格战'}`
            : `步行 10 分钟内中餐 ${n} 家：${cold ? '冷启动，需自带流量（预算 ≥ 3 个月营销）' : '需明确价格 × 体验差异化，避免正面价格战'}`,
          text_en: general
            ? `${n} same-category places within a 10-min walk: ${cold ? 'cold start — budget ≥ 3 months of marketing' : 'differentiate on price × experience'}`
            : `${n} Chinese restaurants within a 10-min walk: ${cold ? 'cold start — budget ≥ 3 months of marketing' : 'differentiate on price × experience'}`,
        });
        break;
      }
      case 'access_traffic':
        out.push({ dimension: w.id, value: input.access.parking.spaces, text_zh: '核实停车位数量与晚市可用性；无轨道站时以车流客为主设计动线', text_en: 'Verify parking count and evening availability; design for drive-in guests when no rail is walkable' });
        break;
      case 'occasion_delivery':
        out.push(daypartCondition(input));
        break;
    }
  }
  return out;
}
