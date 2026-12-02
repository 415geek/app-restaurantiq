/**
 * 审计 §13 permanent regression case: 2406 19th Ave, San Francisco (report
 * 93963e5c, stored before the audit fixes). The fixture is the production model
 * as it was generated; these tests pin what the engine and the renderer must do
 * with it now — and, through the pipeline-level units, what a regeneration
 * must produce. Site identity and Muni transit need data sources (Phase 02)
 * and are listed as pending at the bottom.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { reportModelSchema, type ReportModel } from '@/lib/iq/model/schema';
import { backfillValueModules } from '@/lib/iq/engines/rent-ceiling';
import { alignCaptureToCoverage, type HuffResult } from '@/lib/iq/engines/demand-huff';
import { computeFinance } from '@/lib/iq/engines/finance';
import { scoreDimensions, totalScore, scoredWeight, type ScoreInput } from '@/lib/iq/engines/cuisine-fit';
import { verdictFromScore } from '@/lib/iq/conclusion/conclusion';
import { ReportDocument } from '@/lib/iq/render/pages';
import { customerFacing, precheckReasons } from '@/lib/iq/render/format';
import { templateNarrative } from '@/lib/iq/narrative/templates';
import { resolvePageRefs, pageNumber } from '@/lib/iq/narrative/page-numbers';

const FIXTURE = join(process.cwd(), 'qa', 'fixtures', 'report_model_19thave.json');
const load = (): ReportModel => backfillValueModules(reportModelSchema.parse(JSON.parse(readFileSync(FIXTURE, 'utf8'))));
const render = (m: ReportModel, lang: 'zh' | 'en' | 'es') => renderToStaticMarkup(createElement(ReportDocument, { model: m, lang }));

test('Rent — one rent ceiling across the whole report (审计 §3.1 P0)', () => {
  const m = load();
  const safe = m.value_modules.rent_ceiling!.safe;
  assert.equal(m.finance.max_rent_for_10pct_usd, safe);
  assert.equal(safe, 21_275, 'the conservative-scenario ceiling, not captured × 10 % (83,524)');
  const rentCond = m.score.conditions.find((c) => c.dimension === 'financial_viability')!;
  assert.equal(rentCond.value, safe);
  for (const lang of ['zh', 'en', 'es'] as const) assert.ok(!render(m, lang).includes('83,524'), `${lang}: the old captured × 10 % number must not appear anywhere`);
  const rentRisk = m.risks.find((r) => r.risk_zh.startsWith('未提供月租'))!;
  assert.equal(rentRisk.impact_usd, null, 'the ceiling is a negotiation target, never a priced loss');
});

test('Verdict — a precheck edition withholds score, forecast, ceiling and alternatives (审计 §10 gate)', () => {
  const m = load();
  assert.equal(m.meta.tier, 'precheck');
  assert.equal(m.score.verdict, 'INSUFFICIENT_DATA');
  for (const lang of ['zh', 'en', 'es'] as const) {
    const html = render(m, lang);
    assert.ok((html.match(/withheld-panel/g) ?? []).length >= 4, `${lang}: summary, rent, alternatives and robustness pages carry the withheld panel`);
    assert.ok((html.match(/estimate-banner/g) ?? []).length >= 3, `${lang}: demand and finance pages are banded as estimates`);
    assert.ok(!html.includes('75.6 / 100'), `${lang}: the overall score is not printed on the cover`);
    assert.ok(!/月租上限约 \$|rent ceiling is about \$|tope de alquiler es de unos \$/.test(html), `${lang}: no rent-ceiling figure is published on a withheld edition`);
  }
  for (const page of ['page_1', 'page_2', 'page_rent', 'page_8', 'page_9', 'page_10', 'page_15'] as const) {
    const n = templateNarrative(m, page, 'zh');
    assert.ok(!/\$[\d,]{4,}/.test(n.title), `${page}: a withheld title asserts no dollar figure: ${n.title}`);
  }
});

test('Catchment — straight-line rings are never labelled as travel times (审计 §3.3 P0)', () => {
  const m = load();
  assert.equal(m.trade_area.isochrone_method, 'radius');
  const zh = render(m, 'zh');
  assert.ok(zh.includes('直线 3 英里半径'), 'the 3-mile ring says straight-line radius');
  assert.ok(!zh.includes('为开车 10 分钟范围') && !zh.includes('开车 10 分钟范围，'), 'no ring is labelled as a 10-minute drive (the methods page may explain the approximation)');
  assert.ok(zh.includes('直线半径 0.5 · 1 · 3 · 5 英里 · 非实际通行时间'), 'the method line names the radii, not travel times');
  const en = render(m, 'en');
  assert.ok(en.includes('3-mile straight-line radius'), 'EN labels the 3-mile ring as a straight-line radius');
  assert.ok(!en.includes('is the 10-minute drive area') && !en.includes('>10-minute drive area<'), 'EN never uses the drive-time label for a radius ring');
  assert.ok(!zh.includes('车程 5·10·15 分钟'), 'the map legend names radii, not drive times');
});

test('Competitors — demand only counts rings the competitor sources covered (审计 §3.2 P0)', () => {
  const m = load();
  const huff: HuffResult = {
    captured_monthly_usd: 835_235,
    captured_covers_day: null,
    lunch_usd: 334_094,
    dinner_usd: 459_379,
    dayparts: m.demand.dayparts,
    resident_usd: 734_991,
    workplace_lunch_usd: 100_244,
    by_ring: m.demand.by_ring,
    huff: m.demand.huff,
    competitor_shares: {},
    p_distribution: null,
  };
  const rings = m.trade_area.rings.map((r) => ({ id: r.id, radius_mi: r.radius_mi, area_sq_mi: r.area_sq_mi }));
  // Yelp at 1.6 km is the only live source → a 1.0-mile pool: the 3- and 5-mile rings are excluded.
  const a = alignCaptureToCoverage(huff, rings, 1.0);
  assert.deepEqual(a.excluded.map((e) => e.ring).sort(), ['drive10', 'drive15']);
  assert.equal(a.huff.captured_monthly_usd, 835_235 - 344_256 - 328_355);
  assert.ok(a.huff.by_ring.every((b) => b.ring === 'walk10' || b.ring === 'drive5'));
  const shareSum = a.huff.by_ring.reduce((s, b) => s + b.share, 0);
  assert.ok(shareSum <= 1.001, 'ring shares are shares of the captured total');
  // a 5-mile Overture pool keeps every ring
  assert.equal(alignCaptureToCoverage(huff, rings, 5).excluded.length, 0);
});

test('Revenue — demand-anchored scenarios never exceed the store capacity cap (审计 §3.4 P0)', () => {
  const m = load();
  const f = computeFinance({
    cuisine: m.input.cuisine,
    rent_usd: null,
    sqft: null,
    seats: null,
    capex_usd: null,
    ticket_in: null,
    ticket_delivery: null,
    delivery_ratio: null,
    median_income: 162_729,
    state: 'CA',
    captured_monthly_usd: 835_235,
  });
  assert.equal(f.revenue_basis, 'demand_capture');
  assert.equal(f.capacity_bound, true);
  const base = f.scenarios.find((s) => s.id === 'base')!;
  assert.ok(base.turns_per_day <= 3.0, `base turns ${base.turns_per_day} ≤ archetype base 2.0 × 1.5`);
  assert.ok(base.monthly_revenue < 200_000, `base revenue ${base.monthly_revenue} is a store number, not the market`);
  assert.ok(f.inputs_missing.some((x) => x.includes('产能封顶')));
});

test('Demographics — language proxies are labelled as such, never as ethnicity (审计 §3.6 P0)', () => {
  const m = load();
  for (const lang of ['zh', 'en', 'es'] as const) {
    const html = render(m, lang);
    assert.ok(!html.includes('华裔人口') && !html.includes('Chinese population') && !html.includes('Población china'), `${lang}: no ethnicity label on a language-table number`);
  }
  assert.ok(render(m, 'zh').includes('中文家庭推算人口（估算）'));
  assert.ok(render(m, 'zh').includes('模型权重'), 'audience segments are model weights, not population shares');
});

test('Scoring — missing inputs are N/A and the verdict gate reads the scored weight (审计 §10)', () => {
  const m = load();
  const dims = m.score.dimensions;
  const input: ScoreInput = {
    cuisine: m.input.cuisine,
    range_class: m.input.range_class,
    coverage_ratio: m.demand.coverage_ratio,
    primary_ring: { chinese_hh_share: 0.4, median_income: 162_729, family_share: 0.2, hh: 15_000, area_sq_mi: 3.14 },
    drive5: { hh: 15_000, area_sq_mi: 3.14 },
    jobs_walk10: 5_719,
    competitors: { cluster_score: 70, walk10_l1_l2_count: 11, avg_rating_l1: 2.9, closure_rate: null, l1_delivery_share: null, pool_ok: false },
    access: { walkable_rail: false, nearest_rail_m: 3_416, max_aadt: null, parking: { spaces: null, source: 'none' }, transit_commute_share: 0.2 },
    finance: { occupancy_cost_ratio: null, rent: null, breakeven_monthly: 110_848, safety_monthly: 141_885, base_revenue: 338_640, max_rent_for_10pct_usd: 21_275, rent_target_ratio: 0.1 },
    demand: { captured_monthly_usd: 835_235, lunch_usd: null, dinner_usd: null, dayparts: [] },
  };
  const d = scoreDimensions(input);
  assert.equal(d.find((x) => x.id === 'competitive_position')!.scored, false, 'failed competitor sources → N/A, not 80');
  assert.equal(d.find((x) => x.id === 'financial_viability')!.scored, false, 'no rent → N/A, not 50');
  const sw = scoredWeight(d);
  assert.equal(sw, 65);
  assert.ok(totalScore(d) > 0);
  assert.equal(verdictFromScore(90, { rentMissing: true, scoredWeight: sw, completeness: 85 }), 'CONDITIONAL_GO', 'below 80 scored weight a GO is capped');
  assert.equal(verdictFromScore(90, { rentMissing: false, scoredWeight: 55, completeness: 85 }), 'INSUFFICIENT_DATA', 'below 60 scored weight no verdict is issued');
  assert.ok(dims.length === 6);
});

test('Evidence — the customer PDF carries no script paths or API error codes (审计 §7 p17)', () => {
  const m = load();
  for (const lang of ['zh', 'en', 'es'] as const) {
    const html = render(m, lang);
    for (const leak of ['scripts/', 'PERMISSION_DENIED', 'iq_poi', 'load_overture']) assert.ok(!html.includes(leak), `${lang}: ${leak} leaked`);
  }
  const reasons = precheckReasons(m, 'zh');
  assert.ok(reasons.length >= 1 && reasons.every((r) => !r.includes('scripts/') && !r.includes('PERMISSION')));
  assert.equal(customerFacing('竞品源不可用：D5 iq_poi 未加载：运行 scripts/load_overture.py --metro sf-bay；D6 Google Places 调用失败（PERMISSION_DENIED: The caller does not have permission）：评分类指标标「未获取」', 'zh').includes('scripts'), false);
});

test('Anchors and closures — a failed POI source yields unknown, never zero (审计 §2.4 / §7 p8)', () => {
  const m = load();
  // The stored model predates the flag; the renderer must still never print "0 anchors" once the flag is false.
  const patched: ReportModel = { ...m, competitors: { ...m.competitors, anchors_known: false, closure_rate: null } };
  const zh = render(patched, 'zh');
  assert.ok(zh.includes('华人客流聚集点 未获取'), 'cover caption says anchors were not retrieved');
  assert.ok(!zh.includes('关店率</div><div class="key-value">0.0%'), 'closure rate is not printed as 0 %');
});

test('Rendering — cross-references resolve to the live page order (审计 §7 页码错位)', () => {
  assert.equal(pageNumber('page_rent'), 2);
  assert.equal(pageNumber('page_11'), 12);
  assert.equal(pageNumber('page_14'), 16);
  assert.equal(resolvePageRefs('见第 11 页；详见第 3–4 页'), '见第 12 页；详见第 4–5 页');
  assert.equal(resolvePageRefs('see page 14 and pages 6–7'), 'see page 16 and pages 7–8');
  const m = load();
  const zh = render(m, 'zh');
  assert.ok(zh.includes('六项加权，见第 12 页'), 'the score page is cited as page 12');
  assert.ok(!zh.includes('六项加权，见第 11 页'), 'no stale reference to the old page 11');
  assert.ok(zh.includes('保本线与安全线见第 11 页'), 'the finance page is cited as page 11');
});

test('Pending (Phase 02, needs data sources): site identity and Muni transit', { todo: true }, () => {
  // Site Identity: S & E Cafe + the business-for-sale listing (DataSF registered businesses / MLS).
  // Transit: L Taraval, 28, 28R (GTFS). Today the driver text says heavy rail only and that light rail / bus were not checked.
  const m = load();
  const access = m.score.dimensions.find((d) => d.id === 'access_traffic')!;
  assert.ok(access.drivers.some((d) => d.includes('轨道')));
});
