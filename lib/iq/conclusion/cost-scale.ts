/**
 * 评审 Spec §4.1 单一结论源 (P0-A) — THE fixed-cost scale.
 *
 * Before this module the paid report ran two finance engines with two private
 * copies of the same constants: `lib/iq/engines/finance.ts` (360°) scaled the
 * non-rent fixed budget by 30/12/8/25 % at a flat wage of 22/18/15, while
 * `lib/funnel/iq-finance-model.ts` (web standard report) scaled a *different*
 * baseline by 32/16/12/22 % at 22/20/17/14 with a fourth "hcol_metro" tier.
 * The same egg-tart report therefore printed utilities $1,920 on one surface and
 * $1,260 on the other, and two different break-even lines.
 *
 * Now both engines resolve (concept → archetype) and (income/state → cost tier)
 * HERE, and read the amounts from the single `cost_scale` block of
 * lib/iq/params/defaults.yaml. There is no other place a wage, a utilities share
 * or a baseline fixed budget may be written down.
 *
 * Rent is deliberately absent: it is never estimated (owner rule
 * 「当用户没输入租金信息时，请不要把你认为的租金信息填上」). When the customer
 * gave none, both engines report a rent-excluded model.
 */
import { cuisineById, getDefaults, type ConceptCategory, type CuisineDef } from '../params';

export type CostTier = 'hcol' | 'mcol' | 'lcol';

/** Cost archetypes — the keys of `cost_scale.concepts` in defaults.yaml. */
export const ARCHETYPE_IDS = [
  'bubble_tea',
  'coffee_bakery',
  'qsr',
  'fast_casual',
  'pizza',
  'asian_casual',
  'casual_dining',
  'fine_dining',
] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];

/** Concept category → cost archetype. Subtype exceptions below. */
const CATEGORY_ARCHETYPE: Record<ConceptCategory, ArchetypeId> = {
  chinese_regional: 'asian_casual',
  chinese_format: 'asian_casual',
  asian_other: 'asian_casual',
  bakery_dessert: 'coffee_bakery',
  beverage: 'bubble_tea',
  western_other: 'casual_dining',
};

/** Taxonomy id → cost archetype, where the category alone would be wrong. */
const SUBTYPE_ARCHETYPE: Record<string, ArchetypeId> = {
  hot_pot: 'casual_dining',
  skewers: 'casual_dining',
  chinese_fast: 'qsr',
  mala_tang: 'fast_casual',
  roast: 'qsr',
  noodles: 'fast_casual',
  hk_cafe: 'fast_casual',
  italian: 'pizza',
  mexican: 'fast_casual',
  middle_eastern: 'fast_casual',
  onigiri: 'coffee_bakery',
};

/**
 * The cost archetype of a concept. Both engines call this, so an "egg tart"
 * shop can never be a bakery on one surface and a fast-casual on the other.
 */
export function archetypeIdFor(cuisine: string | CuisineDef): ArchetypeId {
  const cu = typeof cuisine === 'string' ? cuisineById(cuisine) : cuisine;
  return SUBTYPE_ARCHETYPE[cu.id] ?? CATEGORY_ARCHETYPE[cu.category] ?? 'fast_casual';
}

/** Cost tier from the ring / tract household income, with a state fallback when income is unknown. */
export function costTierFor(median_income: number | null | undefined, state: string | null | undefined): CostTier {
  const cs = getDefaults().cost_scale;
  const inc = typeof median_income === 'number' && Number.isFinite(median_income) ? median_income : null;
  if (inc != null) {
    if (inc >= cs.tiers.hcol.min_median_income) return 'hcol';
    if (inc >= cs.tiers.mcol.min_median_income) return 'mcol';
    return 'lcol';
  }
  const st = (state ?? '').trim().toUpperCase();
  if (!st) return 'mcol';
  return cs.hcol_states.some((s) => s.toUpperCase() === st) ? 'hcol' : 'mcol';
}

/** Blended hourly wage of a tier (loaded by `labor.load_factor` inside `laborMonthlyUsd`). */
export function wageUsdPerHour(tier: CostTier): number {
  return getDefaults().cost_scale.tiers[tier].wage_usd_per_hour;
}

export function laborLoadFactor(): number {
  return getDefaults().cost_scale.labor.load_factor;
}

export function hoursPerFteMonth(): number {
  return getDefaults().cost_scale.labor.hours_per_fte_month;
}

/** Monthly loaded labor cost — the ONE formula (FTE × wage × hours × payroll load). */
export function laborMonthlyUsd(headcount: number, tier: CostTier): number {
  const l = getDefaults().cost_scale.labor;
  return Math.round(headcount * wageUsdPerHour(tier) * l.hours_per_fte_month * l.load_factor);
}

/** Default headcount of an archetype; the taxonomy `fte_default` wins when the concept declares one. */
export function headcountFor(archetype: ArchetypeId): number {
  return getDefaults().cost_scale.concepts[archetype].headcount;
}

export interface StaffingPosition {
  role: 'kitchen' | 'front' | 'manager';
  fte: number;
  hours_month: number;
  hourly_usd: number;
  monthly_usd: number;
}

export interface StaffingDetail {
  archetype: ArchetypeId;
  tier: CostTier;
  /** Floor area the staffing was sized for (the customer's, else the archetype default). */
  sqft: number;
  sqft_source: 'user_input' | 'archetype_default';
  seats: number;
  hours_open_per_day: number;
  days_open: number;
  /** Expected orders a day at the archetype's base turns (dine-in + takeout), the volume the crew is sized for. */
  orders_day: number;
  orders_per_labor_hour: number;
  /** Hours the minimum crew needs just to keep the doors open. */
  min_crew_hours_month: number;
  /** Hours the expected volume needs at the productivity benchmark. */
  volume_hours_month: number;
  /** True when the minimum crew, not the volume, set the staff hours. */
  min_crew_bound: boolean;
  /** True when the archetype's full-house headcount capped the result. */
  capped: boolean;
  fte_cap: number;
  positions: StaffingPosition[];
  hours_month: number;
  headcount_fte: number;
  wage_usd_per_hour: number;
  load_factor: number;
  monthly_usd: number;
}

/**
 * 审计整改 P0 (2026-12-10): the labour line used to be the archetype's full-house
 * headcount regardless of the store — a 51-seat neighbourhood restaurant doing
 * 48 orders a day carried 12 FTE ($53,893 a month), 86 % of its non-rent fixed
 * cost, and the verdict hung on it. Staff hours are now the larger of the
 * minimum crew that keeps the doors open and the hours the expected volume
 * needs at the archetype's productivity, plus a manager, capped at the
 * archetype's full-house headcount. Both finance engines call this one function
 * with the same inputs, so the web and the PDF print one labour figure.
 */
export function staffingFor(archetype: ArchetypeId, tier: CostTier, opts: { sqft: number | null; days_open: number; fte_cap?: number | null }): StaffingDetail {
  const cs = getDefaults().cost_scale;
  const p = cs.staffing[archetype] ?? cs.staffing.fast_casual;
  const hours = cs.labor.hours_per_fte_month;
  const wage = wageUsdPerHour(tier);
  const load = cs.labor.load_factor;
  const sqft = opts.sqft != null && opts.sqft > 0 ? opts.sqft : p.default_sqft;
  const seats = Math.max(1, Math.round((sqft / 100) * p.seats_per_100sqft));
  const covers_day = seats * p.base_turns;
  const orders_day = Math.round((covers_day / (1 - Math.min(0.9, p.takeout_share))) * 10) / 10;
  const min_crew_hours = (p.kitchen_min + p.front_min) * p.hours_open_per_day * opts.days_open;
  const volume_hours = (orders_day * opts.days_open) / p.orders_per_labor_hour;
  let staff_hours = Math.max(min_crew_hours, volume_hours);
  const manager_hours = p.manager_fte * hours;
  const fte_cap = opts.fte_cap != null && opts.fte_cap > 0 ? opts.fte_cap : cs.concepts[archetype].headcount;
  let capped = false;
  if ((staff_hours + manager_hours) / hours > fte_cap) {
    capped = true;
    staff_hours = Math.max(0, fte_cap * hours - manager_hours);
  }
  const kitchenShare = p.kitchen_min / (p.kitchen_min + p.front_min);
  const pos = (role: StaffingPosition['role'], h: number): StaffingPosition => ({
    role,
    fte: Math.round((h / hours) * 10) / 10,
    hours_month: Math.round(h),
    hourly_usd: wage,
    monthly_usd: Math.round(h * wage * load),
  });
  const positions = [pos('kitchen', staff_hours * kitchenShare), pos('front', staff_hours * (1 - kitchenShare)), pos('manager', manager_hours)].filter((x) => x.hours_month > 0);
  const hours_month = Math.round(staff_hours + manager_hours);
  return {
    archetype,
    tier,
    sqft,
    sqft_source: opts.sqft != null && opts.sqft > 0 ? 'user_input' : 'archetype_default',
    seats,
    hours_open_per_day: p.hours_open_per_day,
    days_open: opts.days_open,
    orders_day,
    orders_per_labor_hour: p.orders_per_labor_hour,
    min_crew_hours_month: Math.round(min_crew_hours),
    volume_hours_month: Math.round(volume_hours),
    min_crew_bound: min_crew_hours >= volume_hours,
    capped,
    fte_cap,
    positions,
    hours_month,
    headcount_fte: Math.round((hours_month / hours) * 10) / 10,
    wage_usd_per_hour: wage,
    load_factor: load,
    monthly_usd: Math.round(hours_month * wage * load),
  };
}

export interface FixedCostScale {
  tier: CostTier;
  archetype: ArchetypeId;
  /** Baseline (mcol) non-rent fixed budget of the archetype. */
  baseline_usd: number;
  /** Tier multiplier applied to the baseline. */
  multiplier: number;
  /** baseline × multiplier, i.e. utilities + insurance + pos + marketing + misc. */
  other_fixed_total: number;
  utilities: number;
  insurance: number;
  pos: number;
  marketing: number;
  /** The remainder, so the five rows always add up to `other_fixed_total` exactly. */
  misc: number;
}

/**
 * Utilities / insurance / POS / marketing / misc for a concept at a cost tier.
 * Identical output in both engines for the same (concept, tier) — that identity
 * is asserted by lib/iq/conclusion/conclusion.test.ts.
 */
export function fixedCostScaleFor(cuisine: string | CuisineDef, tier: CostTier): FixedCostScale {
  const cs = getDefaults().cost_scale;
  const archetype = archetypeIdFor(cuisine);
  return fixedCostScaleForArchetype(archetype, tier, cs.concepts[archetype].other_fixed_usd);
}

/** Same table, entered by archetype id (the funnel engine resolves the archetype itself). */
export function fixedCostScaleForArchetype(archetype: ArchetypeId, tier: CostTier, baselineOverride?: number): FixedCostScale {
  const cs = getDefaults().cost_scale;
  const baseline_usd = baselineOverride ?? cs.concepts[archetype].other_fixed_usd;
  const multiplier = cs.tiers[tier].other_fixed_multiplier;
  const other_fixed_total = Math.round(baseline_usd * multiplier);
  const utilities = Math.round(other_fixed_total * cs.split.utilities);
  const insurance = Math.round(other_fixed_total * cs.split.insurance);
  const pos = Math.round(other_fixed_total * cs.split.pos);
  const marketing = Math.round(other_fixed_total * cs.split.marketing);
  return {
    tier,
    archetype,
    baseline_usd,
    multiplier,
    other_fixed_total,
    utilities,
    insurance,
    pos,
    marketing,
    misc: other_fixed_total - utilities - insurance - pos - marketing,
  };
}

/** Human-readable provenance for a cost row ("~30% of the non-rent fixed budget × tier 1.12"). */
export function costScaleNote(scale: FixedCostScale, share: number): string {
  return `~${Math.round(share * 100)}% of the $${scale.baseline_usd.toLocaleString('en-US')} non-rent fixed budget × ${scale.tier} tier scale ${scale.multiplier.toFixed(2)} (cost_scale, defaults.yaml)`;
}

/** The split shares, for callers that need to label the rows. */
export function costSplit(): { utilities: number; insurance: number; pos: number; marketing: number; misc: number } {
  const s = getDefaults().cost_scale.split;
  return { ...s, misc: Math.round((1 - s.utilities - s.insurance - s.pos - s.marketing) * 1000) / 1000 };
}
