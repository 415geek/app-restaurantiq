/**
 * GF-008 decision robustness (v4 §2.7). Every scored report must say whether
 * its verdict survives other weightings, what would overturn it, and what
 * happens under stress — all from numbers the model already carries.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { reportModelSchema, type ReportModel } from '../model/schema';
import { computeDecisionRobustness } from './decision-robustness';
import { backfillValueModules } from './rent-ceiling';

const FIXTURE = join(process.cwd(), 'qa', 'fixtures', 'report_model_millbrae.json');
const load = (): ReportModel => reportModelSchema.parse(JSON.parse(readFileSync(FIXTURE, 'utf8')));
const RANK = { INSUFFICIENT_DATA: -1, NO_GO: 0, CONDITIONAL_GO: 1, GO: 2 } as const;

test('GF-008: the default scheme reproduces the stored score and verdict; every scheme sums to 100', () => {
  const m = load();
  const r = computeDecisionRobustness(m)!;
  assert.ok(r, 'every scored report carries a robustness view');
  assert.equal(r.schemes[0].id, 'default');
  assert.equal(r.schemes[0].total, m.score.total);
  assert.equal(r.schemes[0].verdict, m.score.verdict);
  assert.equal(r.verdict, m.score.verdict);
  assert.equal(r.scheme_count, 5);
  for (const s of r.schemes) {
    const sum = Object.values(s.weights).reduce((a, b) => a + b, 0);
    assert.equal(Math.round(sum), 100, `${s.id} weights sum to 100`);
    assert.ok(s.total >= r.total_min && s.total <= r.total_max);
  }
  assert.equal(r.stable_count, r.schemes.filter((s) => s.verdict === r.verdict).length);
  assert.equal(r.verdict_stable, r.stable_count === r.scheme_count);
});

test('GF-008: the Millbrae NO GO is stable under all five weightings and no scan step invents a higher tier below its flip point', () => {
  const m = load();
  const r = computeDecisionRobustness(m)!;
  assert.equal(r.verdict, 'NO_GO');
  assert.equal(r.verdict_stable, true, 'a 22 % coverage site is NO GO however the six dimensions are weighted');
  for (const d of r.drivers) {
    assert.equal(d.down, null, `${d.id}: nothing sits below NO GO`);
    if (d.up) {
      assert.ok(RANK[d.up.verdict] > RANK[r.verdict]);
      assert.ok(d.up.multiple !== 1);
      assert.equal(d.up.value, Math.round(d.current! * d.up.multiple));
    }
  }
  const demand = r.drivers.find((d) => d.id === 'captured_demand')!;
  assert.equal(demand.grade, 'ESTIMATED');
  assert.ok(demand.up == null || demand.up.multiple > 1, 'more demand can only raise the verdict');
  const rent = r.drivers.find((d) => d.id === 'rent')!;
  assert.equal(rent.grade, 'REPORTED', 'the customer typed the rent');
  assert.ok(rent.up == null || rent.up.multiple < 1, 'less rent can only raise the verdict');
});

test('GF-008: stress rows are monotone and self-consistent with the finance model', () => {
  const m = load();
  const r = computeDecisionRobustness(m)!;
  const base = r.stress.find((s) => s.id === 'base')!;
  assert.equal(base.monthly_revenue, Math.round(m.finance.scenarios.find((s) => s.id === 'base')!.monthly_revenue));
  assert.equal(base.breakeven_monthly, m.finance.breakeven_monthly);
  const drops = ['revenue_minus_10', 'revenue_minus_20', 'revenue_minus_30'].map((id) => r.stress.find((s) => s.id === id)!);
  for (let i = 1; i < drops.length; i++) assert.ok(drops[i].monthly_profit < drops[i - 1].monthly_profit, 'a bigger revenue drop can only cut profit');
  for (const s of r.stress) {
    assert.equal(s.covers_breakeven, s.monthly_revenue >= s.breakeven_monthly);
    assert.ok(s.monthly_profit <= base.monthly_profit, `${s.id} is a shock, never a gift`);
  }
  assert.ok(r.stress.some((s) => s.id === 'rent_up'), 'with a rent given, the rent shock row exists');
  assert.ok(r.min_orders_day != null && r.base_orders_day != null);
  assert.ok(r.min_orders_day > r.base_orders_day, 'a site below break-even needs more orders than its base day');
  assert.equal(r.reserve_usd, Math.round(m.finance.fixed_cost.total! * r.reserve_months));
});

test('GF-008: a viable site has a down flip point for demand and the evidence ladder grades the rent as REPORTED', () => {
  const m = load();
  // Lift the site to GO territory by hand: strong coverage, cheap rent, generous dimensions.
  const v: ReportModel = structuredClone(m);
  v.demand.captured_monthly_usd = m.finance.breakeven_monthly! * 1.4;
  v.demand.coverage_ratio = 1.4;
  v.finance.occupancy_cost_ratio = 0.08;
  v.finance.fixed_cost.rent = Math.round(v.demand.captured_monthly_usd * 0.08);
  v.finance.fixed_cost.total = m.finance.fixed_cost.total! - m.finance.fixed_cost.rent! + v.finance.fixed_cost.rent;
  v.finance.breakeven_monthly = Math.round(v.finance.fixed_cost.total / m.finance.contribution_margin!);
  v.finance.safety_monthly = Math.round(v.finance.breakeven_monthly * 1.28);
  for (const d of v.score.dimensions) d.score = d.id === 'demand_coverage' ? 95 : d.id === 'financial_viability' ? 85 : 80;
  v.score.total = Math.round(v.score.dimensions.reduce((s, d) => s + (d.score * d.weight) / 100, 0) * 10) / 10;
  v.score.verdict = 'GO';
  const r = computeDecisionRobustness(v)!;
  assert.equal(r.verdict, 'GO');
  const demand = r.drivers.find((d) => d.id === 'captured_demand')!;
  assert.ok(demand.down, 'a GO must say how much demand it can lose before the verdict falls');
  assert.ok(demand.down!.multiple < 1 && demand.down!.value < demand.current!);
  assert.equal(demand.up, null, 'nothing sits above GO');
  const rent = r.drivers.find((d) => d.id === 'rent')!;
  assert.ok(rent.down, 'a GO must say the rent at which the verdict falls');
  assert.ok(rent.down!.multiple > 1);
  assert.deepEqual(r.evidence.map((e) => e.id), ['population', 'competitors', 'rent', 'captured_demand', 'breakeven', 'verdict']);
  assert.equal(r.evidence.find((e) => e.id === 'verdict')!.grade, 'INFERRED');
});

test('GF-008: without a rent the rent driver is UNKNOWN and carries no flip point; the backfill fills stored models once', () => {
  const m = load();
  const noRent: ReportModel = structuredClone(m);
  noRent.finance.rent_excluded = true;
  noRent.finance.fixed_cost.rent = null;
  const r = computeDecisionRobustness(noRent)!;
  const rent = r.drivers.find((d) => d.id === 'rent')!;
  assert.equal(rent.grade, 'UNKNOWN');
  assert.equal(rent.down, null);
  assert.equal(rent.up, null);
  assert.ok(!r.stress.some((s) => s.id === 'rent_up'));
  assert.equal(r.evidence.find((e) => e.id === 'rent')!.grade, 'UNKNOWN');
  const filled = backfillValueModules(m);
  assert.ok(filled.value_modules.robustness);
  assert.equal(backfillValueModules(filled), filled, 'idempotent');
});
