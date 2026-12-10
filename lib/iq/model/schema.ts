/**
 * report_model.json — the single source of truth for every number in the
 * paid report (研发提示词 附录 D, extended with the fields the engines need).
 *
 * Rules enforced here and in lib/iq/qa/gates.ts:
 * - every figure the report shows exists in this document exactly once
 * - missing data is `null` (rendered as 「未获取」), never an estimate
 * - narrative is generated FROM this document and may only cite its fields
 */
import { z } from 'zod';
import { conclusionSchema } from '../conclusion/schema';
import { reconcileModelToConclusion } from '../conclusion/reconcile';

export const nullableNum = z.number().nullable();

export const sourceRowSchema = z.object({
  id: z.string(), // D1..D12
  name: z.string(),
  status: z.enum(['ok', 'partial', 'failed']),
  fetched_at: z.string(),
  coverage_note: z.string(),
  license: z.string(),
  cost_usd: z.number(),
  source: z.string(),
  degraded_from: z.string().optional(),
});
export type SourceRow = z.infer<typeof sourceRowSchema>;

export const ringIdSchema = z.enum(['walk10', 'drive5', 'drive10', 'drive15']);
export type RingId = z.infer<typeof ringIdSchema>;

export const geometrySchema = z.union([
  z.object({ type: z.literal('Polygon'), coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))) }),
  z.object({
    type: z.literal('MultiPolygon'),
    coordinates: z.array(z.array(z.array(z.tuple([z.number(), z.number()])))),
  }),
]);

export const ringSchema = z.object({
  id: ringIdSchema,
  method: z.enum(['mapbox', 'radius']),
  minutes: z.number(),
  radius_mi: nullableNum,
  geometry: geometrySchema,
  area_sq_mi: z.number(),
  pop: nullableNum,
  hh: nullableNum,
  median_income: nullableNum, // household-weighted
  chinese_hh_share: nullableNum, // C16001 Chinese-speaker share (proxy, see D2)
  chinese_pop: nullableNum,
  age_25_44_share: nullableNum,
  family_share: nullableNum,
  avg_hh_size: nullableNum,
  renter_share: nullableNum,
  jobs: nullableNum,
  jobs_method: z.enum(['lodes_wac', 'acs_b08301_estimate', 'none']),
  restaurant_spend_usd: nullableNum, // annual
  chinese_spend_usd: nullableNum, // annual
  cuisine_demand_usd: nullableNum, // annual, for input cuisine
  block_groups: z.number(), // count contributing
});
export type Ring = z.infer<typeof ringSchema>;

export const competitorSchema = z.object({
  id: z.string(),
  name: z.string(),
  name_zh: z.string().nullable(),
  lat: z.number(),
  lng: z.number(),
  distance_mi: z.number(),
  drive_min: nullableNum,
  rating: nullableNum,
  rating_count: nullableNum,
  price_level: nullableNum,
  sub_cuisine: z.string(),
  layer: z.enum(['L1', 'L2', 'L3', 'L4']),
  is_chain: z.boolean(),
  traffic_tier: z.number().int().min(1).max(5).nullable(),
  monthly_review_growth: nullableNum,
  huff_share: nullableNum,
  operating_status: z.string(),
  // 'both' predates the third source; 'multi' is two or more of overture / google / yelp.
  source: z.enum(['overture', 'google', 'yelp', 'both', 'multi']),
  hours_per_week: nullableNum,
  offers_delivery: z.boolean().nullable(),
  /** §4.2 walking network distance (Distance Matrix), metres; when present `distance_mi` is the walking distance. */
  walk_m: nullableNum.optional(),
  walk_min: nullableNum.optional(),
});
export type Competitor = z.infer<typeof competitorSchema>;

/** §4.2 Layer 3 品牌锚点: city-wide brand benchmarks (≥ 500 reviews) — never counted in density / cluster / Huff / coverage. */
export const brandAnchorSchema = z.object({
  id: z.string(),
  name: z.string(),
  name_zh: z.string().nullable(),
  lat: z.number(),
  lng: z.number(),
  /** Straight-line distance from the site. */
  distance_mi: z.number(),
  rating: nullableNum,
  rating_count: nullableNum,
  price_level: nullableNum,
  primary_type: z.string().nullable(),
  /** True when the anchor is also inside Layer 1 / 2 (shown on a card as well). */
  in_trade_area: z.boolean(),
});
export type BrandAnchor = z.infer<typeof brandAnchorSchema>;

/**
 * 评审 Spec §4.4 计数单一化: the ONE set of competitor counts every surface
 * prints (page 7 / 8, the dashboard, the confidence section, the provenance
 * table, the funnel metrics digest). No module re-counts and no narrative may
 * restate a competitor number that is not one of these fields.
 *
 * `total` = direct + same_category — the competitive set. Layer-3 occasion
 * substitutes (`l3`) and city-wide brand anchors (`anchors`) are reported
 * separately and are NEVER inside `total`.
 */
export const competitorCountsSchema = z.object({
  total: z.number(),
  direct: z.number(),
  same_category: z.number(),
  l3: z.number(),
  anchors: z.number(),
  by_source: z.object({ google: z.number(), yelp: z.number(), foursquare: z.number() }),
  /** 审计整改 P0: direct + same-category stores inside the primary ring — the numerator of the density row. */
  primary_ring: nullableNum.optional(),
});
export type CompetitorCounts = z.infer<typeof competitorCountsSchema>;

/** §4.2 品类空白判定: a same-category store whose menu / review / editorial text shows it also sells the concept. */
export const alsoSellingSchema = z.object({
  id: z.string(),
  name: z.string(),
  distance_mi: z.number(),
  evidence: z.enum(['review', 'editorial', 'menu']),
  quote: z.string().optional(),
});
export type AlsoSellingStore = z.infer<typeof alsoSellingSchema>;

/** Counts for a model stored before §4.4 — derived once, here, so no surface ever counts for itself. */
function backfillCounts(c: {
  l1: Competitor[];
  l2: Competitor[];
  l2_count: number;
  l3_count: number;
  brand_anchors?: BrandAnchor[];
}): CompetitorCounts {
  const counted = [...c.l1, ...c.l2];
  return {
    total: c.l1.length + c.l2.length,
    direct: c.l1.length,
    same_category: c.l2.length || c.l2_count,
    l3: c.l3_count,
    anchors: c.brand_anchors?.length ?? 0,
    by_source: {
      google: counted.filter((x) => x.source === 'google' || x.source === 'both' || x.source === 'multi').length,
      yelp: counted.filter((x) => x.source === 'yelp' || x.source === 'multi').length,
      foursquare: 0,
    },
  };
}

/** v4 §2.1: the rent ceiling — see lib/iq/engines/rent-ceiling.ts. */
/** v4 §2.7: decision robustness — weight sensitivity, flip points, stress rows, evidence grades. */
const verdictEnum = z.enum(['GO', 'CONDITIONAL_GO', 'NO_GO', 'INSUFFICIENT_DATA']);
const evidenceGradeEnum = z.enum(['VERIFIED', 'REPORTED', 'ESTIMATED', 'INFERRED', 'UNKNOWN']);
const flipPointSchema = z.object({ value: z.number(), multiple: z.number(), verdict: verdictEnum });
export const robustnessSchema = z.object({
  verdict: verdictEnum,
  total: z.number(),
  cap: verdictEnum,
  completeness: z.number(),
  schemes: z.array(
    z.object({
      id: z.enum(['default', 'demand_led', 'finance_led', 'competition_led', 'equal']),
      weights: z.record(z.string(), z.number()),
      total: z.number(),
      verdict: verdictEnum,
    }),
  ),
  verdict_stable: z.boolean(),
  stable_count: z.number(),
  scheme_count: z.number(),
  total_min: z.number(),
  total_max: z.number(),
  drivers: z.array(
    z.object({
      id: z.enum(['captured_demand', 'rent', 'non_rent_fixed']),
      grade: evidenceGradeEnum,
      current: nullableNum,
      down: flipPointSchema.nullable(),
      up: flipPointSchema.nullable(),
    }),
  ),
  evidence: z.array(z.object({ id: z.enum(['population', 'competitors', 'rent', 'captured_demand', 'breakeven', 'verdict']), grade: evidenceGradeEnum })),
  stress: z.array(
    z.object({
      id: z.enum(['base', 'revenue_minus_10', 'revenue_minus_20', 'revenue_minus_30', 'cogs_up', 'labor_up', 'rent_up']),
      shock: z.number(),
      monthly_revenue: z.number(),
      breakeven_monthly: z.number(),
      monthly_profit: z.number(),
      covers_breakeven: z.boolean(),
    }),
  ),
  min_orders_day: nullableNum,
  base_orders_day: nullableNum,
  reserve_months: z.number(),
  reserve_usd: nullableNum,
});

export const rentCeilingSchema = z.object({
  basis: z.enum(['pessimistic', 'base']),
  demand_lo: z.number(),
  target_ratio: z.number(),
  contribution_margin: z.number(),
  non_rent_fixed: z.number(),
  safe: z.number(),
  critical: z.number(),
  stress: z.number(),
  stress_drop: z.number(),
  affordable: z.boolean().default(true),
  base_safe: z.number().nullable().default(null),
  base_critical: z.number().nullable().default(null),
  asking: z.number().nullable(),
  gap_monthly: z.number().nullable(),
  gap_lease: z.number().nullable(),
  lease_months: z.number(),
  equivalents: z.array(
    z.discriminatedUnion('type', [
      z.object({ type: z.literal('free_rent_month'), value: z.number(), amortize_months: z.number() }),
      z.object({ type: z.literal('ti_allowance'), unit_usd: z.number(), value: z.number(), amortize_months: z.number() }),
      z.object({ type: z.literal('percentage_rent_cap'), threshold_monthly_sales: z.number() }),
    ]),
  ),
});

/** v4 §1.3: one flagged input and how it was resolved. */
export const inputSanitySchema = z.object({
  field: z.enum(['rent_usd', 'sqft', 'ticket_in']),
  value: z.number(),
  /** Why it was flagged. */
  reason: z.enum(['below_floor', 'below_corridor', 'above_corridor', 'size_concept_mismatch', 'ticket_out_of_band']),
  /** The benchmark the value was compared against, when one existed. */
  benchmark: z.object({ value: z.number(), label: z.string(), source: z.string() }).nullable(),
  /** The value is kept out of every score until the customer confirms it. */
  blocks_scoring: z.boolean(),
  /** Customer's answer from the confirmation bar; null until answered. */
  confirmation: z.enum(['net', 'nnn_base', 'promo', 'typo']).nullable(),
  confirmed: z.boolean(),
});
export type InputSanityFlag = z.infer<typeof inputSanitySchema>;

/** The document shape. `reportModelSchema` below adds the single-conclusion guard. */
const reportModelShape = z.object({
  meta: z.object({
    report_id: z.string(),
    generated_at: z.string(),
    data_as_of: z.string(),
    tier: z.enum(['paid', 'precheck']),
    engine_version: z.string(),
    cost_usd: z.number(),
    cost_breakdown: z.record(z.string(), z.number()),
    elapsed_ms: z.number(),
    /** Report language (the language the narratives were generated in). */
    language: z.enum(['en', 'zh', 'es']),
    /** Language of the stored narrative_json when it differs from `language` (set by the loader from `narrative_json.__lang`). */
    narrative_language: z.enum(['en', 'zh', 'es']).optional(),
    /**
     * §4.1 ordering: 'template' when the deterministic core ran without prose (it now
     * runs BEFORE the web draft), 'llm' once the narrative pass has written the pages.
     * The 360° route uses it to run the prose pass exactly once, never recomputing
     * the frozen numbers.
     */
    narrative_pass: z.enum(['template', 'llm', 'llm-pro']).optional(),
    precheck_reasons: z.array(z.string()),
    /** Declared fallbacks that keep the report deliverable (e.g. Overture not loaded → Google-only POI base). */
    degradations: z.array(z.string()),
  }),
  input: z.object({
    address: z.string(),
    matched_address: z.string().nullable(),
    lat: z.number(),
    lng: z.number(),
    cuisine: z.string(),
    cuisine_label_zh: z.string(),
    cuisine_label_en: z.string(),
    /** §4.1: Spanish label, concept category and demand audience of the taxonomy entry (absent on models stored before §4.1 → Chinese). */
    cuisine_label_es: z.string().optional(),
    concept_category: z.enum(['chinese_regional', 'chinese_format', 'asian_other', 'bakery_dessert', 'beverage', 'western_other']).optional(),
    audience: z.enum(['chinese', 'general']).optional(),
    range_class: z.enum(['everyday', 'regular', 'destination']),
    rent_usd: nullableNum,
    sqft: nullableNum,
    seats: nullableNum,
    capex_usd: nullableNum,
    ticket_in: nullableNum,
    ticket_delivery: nullableNum,
    delivery_ratio: nullableNum,
    parking_spaces: nullableNum,
    existing_stores: z.array(z.object({ address: z.string(), lat: z.number().optional(), lng: z.number().optional() })),
  }),
  geo: z.object({
    block: z.string(),
    block_group: z.string(),
    tract: z.string(),
    zcta: z.string().nullable(),
    county: z.string(),
    county_name: z.string().nullable(),
    state: z.string(),
    metro: z.string().nullable(),
  }),
  trade_area: z.object({
    primary_ring: ringIdSchema,
    rings: z.array(ringSchema),
    county_benchmark: z.object({
      chinese_hh_share: nullableNum,
      median_income: nullableNum,
    }),
    isochrone_method: z.enum(['mapbox', 'radius']),
  }),
  audience: z.object({
    /**
     * P1-i 客群指数: `share` and `index` share ONE basis (engines/audience.ts).
     * `share` is the segment's share of the primary ring's households — the four
     * segments partition the ring and sum to 1 ± 0.02. `index` is that share ÷ the
     * SAME segment's county share × 100 (100 = the county average), null when the
     * county row is missing. `basis` names that denominator in the report.
     */
    segments: z.array(
      z.object({
        id: z.enum(['chinese_family', 'commuter_professional', 'young_chinese', 'non_chinese_explorer']),
        share: z.number(),
        index: nullableNum,
        basis: z.string(),
      }),
    ),
    lunch_dinner_split: z.tuple([z.number(), z.number()]),
  }),
  competitors: z.object({
    guard_passed: z.boolean(),
    guard_notes: z.array(z.string()),
    /**
     * 底层重构 §3.1: a Layer-1/2 search came back at the API's per-call cap, so
     * its area was never exhausted. Defaults false so models stored before this
     * field still parse — they simply make no truncation claim either way.
     */
    pool_truncated: z.boolean().default(false),
    candidates_total: z.number(),
    l1: z.array(competitorSchema),
    l2: z.array(competitorSchema),
    l2_count: z.number(),
    l3_count: z.number(),
    l4: z.array(competitorSchema),
    walk10_l1_l2_count: z.number(),
    density_per_10k_residents: nullableNum,
    density_per_10k_chinese: nullableNum,
    hhi: nullableNum,
    avg_rating_l1: nullableNum,
    weighted_rating_l1: nullableNum,
    price_ladder: z.array(z.object({ level: z.number(), count: z.number() })),
    closure_rate: nullableNum,
    cluster_score: z.number(),
    benchmark_revenue_band: z.object({ p25: nullableNum, median: nullableNum, p75: nullableNum, method: z.string() }),
    void: z.object({
      is_void: z.boolean(),
      reason: z.string(),
      density_vs_hub_median: nullableNum,
      conditions: z.object({ chinese_pop_ok: z.boolean(), density_ok: z.boolean(), l2_ok: z.boolean() }),
    }),
    metro_sub_cuisine_total: nullableNum,
    /** Candidate pool radius (§3.1, max(3 mi, drive15)); L1/L2 are only searched inside it. */
    pool_radius_mi: z.number().optional(),
    /** 审计 §2.4: false when every POI source failed — anchor counts are unknown, not zero. */
    anchors_known: z.boolean().default(true),
    /** Nearest same-cuisine restaurant found *outside* the pool — "no L1" is a finding, not a gap. */
    l1_nearest_outside_pool: z.object({ name: z.string(), distance_mi: z.number() }).nullable().optional(),
    /** §4.2 Layer 3 brand anchors (city-wide, ≥ 500 reviews, top 5). Not competitors: excluded from every count. */
    brand_anchors: z.array(brandAnchorSchema).optional(),
    /** Largest Layer-1 keyword-search radius completed (800 → 1600 m); null when Google did not run. */
    l1_search_radius_m: nullableNum.optional(),
    /** Layer-1 steps completed (e.g. ["direct@800", "direct@1600"]); a void claim requires both. */
    l1_layers_tried: z.array(z.string()).optional(),
    /**
     * §4.2 品类空白判定加硬约束. 'true' only when the Layer-1 keyword search
     * returned 0 hits at BOTH 0.5 and 1 mile AND no Layer-2 (same-category)
     * store's menu / review / editorial text mentions the concept. 'unknown'
     * when the text probe could not be completed — never a gap claim.
     */
    category_gap: z.enum(['true', 'false', 'unknown']).default('unknown'),
    /** Same-category stores that also sell the concept ("无专营店，但 N 家兼售"). */
    also_selling: z.array(alsoSellingSchema).default([]),
    /** Same-category stores with no text at all: unverifiable, never counted as "does not sell it". */
    also_selling_unknown_count: z.number().default(0),
    /** §4.2 demand consequence: factor the demand coverage ratio must be multiplied by (0.8), or null. */
    coverage_discount: nullableNum.default(null),
    /** Why `coverage_discount` was applied; null when it was not. */
    coverage_adjustment: z.string().nullable().default(null),
    /** §4.4 P1-e: the ONE competitive-strength number — score.dimensions.competitive_position. Never recomputed. */
    competition_score: nullableNum.default(null),
    /** §4.4 P1-a: the ONE set of counts every surface prints. */
    counts: competitorCountsSchema.optional(),
  }).transform((c) => ({ ...c, counts: c.counts ?? backfillCounts(c) })),
  demand: z.object({
    captured_monthly_usd: nullableNum,
    /**
     * 审计整改 P0 (2026-12-10): the capture is an estimate, so it carries its band —
     * the same Huff model re-run with the distance-decay exponent ±0.5 (the
     * least certain parameter), aligned to the same coverage. [low, high].
     */
    captured_range_monthly_usd: z.tuple([z.number(), z.number()]).nullable().default(null),
    captured_range_method: z.string().nullable().default(null),
    captured_covers_day: nullableNum,
    /** 午市 daypart total (resident 午市 slice + the walk10 workplace pool). */
    lunch_usd: nullableNum,
    /** 晚市 daypart total. */
    dinner_usd: nullableNum,
    /**
     * §4.3 daypart 按业态取值 — captured demand split across 早市 / 午市 / 午后 / 晚市 by
     * the concept's own taxonomy table, in clock order, `share` summing to 1. `[]` on a
     * model stored before §4.3 (page 5 then falls back to lunch_usd / dinner_usd).
     */
    dayparts: z
      .array(z.object({ id: z.enum(['breakfast', 'lunch', 'afternoon', 'dinner']), share: z.number(), monthly_usd: z.number() }))
      .default([]),
    coverage_ratio: nullableNum,
    by_ring: z.array(z.object({ ring: ringIdSchema, monthly_usd: z.number(), share: z.number() })),
    /** 审计 §3.2: the radius the competitor sources actually covered; rings beyond it are not counted in captured demand. */
    coverage_radius_mi: nullableNum.default(null),
    /** Rings whose demand was left out because no competitor source covered them (listed, never silently dropped). */
    excluded_rings: z.array(z.object({ ring: ringIdSchema, monthly_usd: z.number(), radius_mi: nullableNum })).default([]),
    cuisine_share: z.number(),
    cuisine_share_method: z.string(),
    huff: z.object({ alpha: z.number(), beta: z.number(), site_attractiveness: nullableNum, competitor_set: z.number() }),
  }),
  access: z.object({
    /** Heavy-rail stations (BART / Caltrain) and, since Phase 02, walkable light-rail / streetcar lines with their nearest stop. `kind` absent = heavy rail (older models). */
    transit: z.array(
      z.object({
        system: z.string(),
        name: z.string(),
        distance_m: z.number(),
        avg_weekday_exits: nullableNum,
        kind: z.enum(['heavy_rail', 'light_rail', 'streetcar']).optional(),
        lat: nullableNum.optional(),
        lng: nullableNum.optional(),
        walkable: z.boolean().optional(),
      }),
    ),
    aadt: z.array(z.object({ route: z.string(), aadt: z.number(), year: z.number(), distance_m: z.number() })),
    parking: z.object({ spaces: nullableNum, source: z.enum(['user_input', 'overture_estimate', 'none']) }),
    commute_mix: z.object({ transit: nullableNum, walk: nullableNum, drove_alone: nullableNum }),
    /**
     * 审计 Phase 02: local transit (SF Muni) — every route with a stop inside the
     * walk radius. `coverage: 'outside'` means the stop table does not cover the
     * site and nothing is claimed about buses there; null = not available on
     * this model (stored before Phase 02 or the table failed to load).
     */
    local_transit: z
      .object({
        agency: z.string(),
        coverage: z.enum(['covered', 'outside']),
        walk_radius_m: z.number(),
        stops_walkable: z.number(),
        data_as_of: z.string().nullable(),
        routes: z.array(
          z.object({
            name: z.string(),
            kind: z.enum(['light_rail', 'streetcar', 'cable_car', 'rapid', 'express', 'local']),
            nearest_stop: z.string(),
            distance_m: z.number(),
            lat: nullableNum,
            lng: nullableNum,
          }),
        ),
      })
      .nullable()
      .default(null),
  }),
  /**
   * 审计 Phase 02 §2.1 site identity: who is registered at the address today
   * and who was before (DataSF registered businesses). null when the source
   * did not run or does not cover the address — never an empty history.
   */
  site_identity: z
    .object({
      source: z.string(),
      address_key: z.string(),
      records: z.number(),
      tenancies: z.array(
        z.object({
          dba: z.string(),
          owner: z.string().nullable(),
          start: z.string().nullable(),
          end: z.string().nullable(),
          active: z.boolean(),
          naics: z.string().nullable(),
          license: z.string().nullable(),
          restaurant: z.boolean().nullable(),
        }),
      ),
      current: z.array(z.string()),
      latest_registration: z.object({ dba: z.string(), owner: z.string().nullable(), start: z.string(), restaurant: z.boolean().nullable() }).nullable(),
      latest_registration_days: nullableNum,
      prior_restaurants: z.array(z.object({ dba: z.string(), start: z.string().nullable(), end: z.string().nullable() })),
      floor_area_band: z.string().nullable(),
      turnover_10y: z.number(),
      data_as_of: z.string().nullable(),
    })
    .nullable()
    .default(null),
  finance: z.object({
    method: z.string(),
    fixed_cost: z.object({
      rent: nullableNum,
      labor: nullableNum,
      utilities: nullableNum,
      insurance: nullableNum,
      pos: nullableNum,
      marketing: nullableNum,
      misc: nullableNum,
      total: nullableNum,
    }),
    /**
     * 审计整改 P0 (2026-12-10): how the labour line was built — minimum crew vs
     * expected volume, positions, wage, load. Null on models stored before it.
     */
    labor_detail: z
      .object({
        archetype: z.string(),
        tier: z.string(),
        sqft: z.number(),
        sqft_source: z.enum(['user_input', 'archetype_default']),
        seats: z.number(),
        hours_open_per_day: z.number(),
        days_open: z.number(),
        orders_day: z.number(),
        orders_per_labor_hour: z.number(),
        min_crew_hours_month: z.number(),
        volume_hours_month: z.number(),
        min_crew_bound: z.boolean(),
        capped: z.boolean(),
        fte_cap: z.number(),
        positions: z.array(z.object({ role: z.enum(['kitchen', 'front', 'manager']), fte: z.number(), hours_month: z.number(), hourly_usd: z.number(), monthly_usd: z.number() })),
        hours_month: z.number(),
        headcount_fte: z.number(),
        wage_usd_per_hour: z.number(),
        load_factor: z.number(),
        monthly_usd: z.number(),
      })
      .nullable()
      .default(null),
    /** 'user_input' when the customer gave a monthly rent, 'not_provided' otherwise (rent is never estimated). */
    rent_source: z.string(),
    /** True when no rent was provided: fixed_cost.total, break-even, safety line, vs_breakeven and coverage EXCLUDE rent. */
    rent_excluded: z.boolean().default(false),
    /**
     * 审计 §3.1 registry: THE rent ceiling — conservative scenario capped by captured
     * demand × the archetype target ratio (finance.ts `rentCeilingSafe`). Identical to
     * value_modules.rent_ceiling.safe; every page reads one of the two.
     */
    max_rent_for_10pct_usd: nullableNum.default(null),
    /** The target occupancy ratio the ceiling used (0.10, or 0.08 for bakery / beverage). */
    rent_target_ratio: nullableNum.default(null),
    /** 审计 §3.4: the demand-anchored scenarios hit the archetype's capacity cap (turns ≤ base × capacity_cap_multiple). */
    capacity_bound: z.boolean().default(false),
    /** 审计 §5.1: benchmark anomalies that call for a review of the inputs (e.g. operating margin far above the industry median). */
    review_flags: z.array(z.string()).default([]),
    contribution_margin: nullableNum,
    variable_rate: nullableNum,
    breakeven_monthly: nullableNum,
    safety_monthly: nullableNum,
    /**
     * §4.1 单一结论源: which basis produced `scenarios` — seats × turns (the
     * default), or the modelled captured demand when the customer gave neither
     * seats nor floor area. The conclusion prints it; there is never a second table.
     */
    revenue_basis: z.enum(['seats_turns', 'demand_capture']).default('seats_turns'),
    scenarios: z.array(
      z.object({
        id: z.enum(['pessimistic', 'base', 'optimistic']),
        turns_per_day: z.number(),
        delivery_ratio: z.number(),
        ticket_in: z.number(),
        ticket_delivery: z.number(),
        seats: z.number(),
        days_open: z.number(),
        dine_in_covers_day: z.number(),
        delivery_orders_day: z.number(),
        orders_day: z.number(),
        monthly_revenue: z.number(),
        vs_breakeven: nullableNum,
      }),
    ),
    sensitivity: z.array(
      z.object({ id: z.string(), label_zh: z.string(), label_en: z.string(), monthly_revenue_delta: z.number(), breaks_breakeven: z.boolean() }),
    ),
    occupancy_cost_ratio: nullableNum, // rent / captured revenue; null when rent was not provided
    payback_months: nullableNum, // null unless capex provided (and rent provided — profit without rent is not a payback)
    inputs_missing: z.array(z.string()),
  }),
  score: z.object({
    total: z.number(),
    verdict: z.enum(['GO', 'CONDITIONAL_GO', 'NO_GO', 'INSUFFICIENT_DATA']),
    dimensions: z.array(
      z.object({
        id: z.enum([
          'demand_coverage',
          'audience_fit',
          'competitive_position',
          'access_traffic',
          'financial_viability',
          'occasion_delivery',
        ]),
        label_zh: z.string(),
        label_en: z.string(),
        score: z.number(),
        weight: z.number(),
        weighted: z.number(),
        drivers: z.array(z.string()),
        /** 审计 §10: false = the inputs were missing, the dimension is N/A and carries no weight in the total (never a neutral 50). */
        scored: z.boolean().default(true),
      }),
    ),
    /** Σ weight of the scored dimensions (0–100); the total is renormalised over it. */
    scored_weight: z.number().default(100),
    conditions: z.array(z.object({ dimension: z.string(), text_zh: z.string(), text_en: z.string(), value: nullableNum })),
    alternatives: z.array(z.object({ cuisine: z.string(), label_zh: z.string(), label_en: z.string(), label_es: z.string().optional(), total: z.number(), verdict: z.string() })),
    user_cuisine_rank: z.number(),
    cannibalization: z.array(z.object({ store: z.string(), diverted_share: z.number() })),
  }),
  /**
   * 评审 Spec §4.6 (P1-c): every risk carries EITHER a monthly `impact_usd` with
   * the formula that produced it, OR the reason no amount exists. The renderer
   * puts the first kind in the register table (whose total is therefore never $0)
   * and folds the second kind into the pre-lease checklist prose.
   * The four `*_zh / *_en` fields default to null so models stored before §4.6 parse.
   */
  risks: z.array(
    z.object({
      id: z.number(),
      risk_zh: z.string(),
      risk_en: z.string(),
      prob: z.enum(['low', 'medium', 'high']),
      impact_usd: nullableNum,
      /** The arithmetic behind `impact_usd`, in plain words and model numbers; null when there is no amount. */
      impact_formula_zh: z.string().nullable().default(null),
      impact_formula_en: z.string().nullable().default(null),
      /** Why this risk carries no amount; null when it does. */
      unquantified_zh: z.string().nullable().default(null),
      unquantified_en: z.string().nullable().default(null),
      trigger: z.string(),
      hedge: z.string(),
    }),
  ),
  confidence: z.object({
    total: z.number(),
    level: z.enum(['low', 'medium', 'high']),
    components: z.record(z.string(), z.object({ weight: z.number(), quality: z.number(), note: z.string() })),
  }),
  sources: z.array(sourceRowSchema),
  narrative: z.record(
    z.string(),
    z.object({ title: z.string(), body: z.string(), refs: z.array(z.string()), provider: z.string().optional(), guard: z.string().optional() }),
  ),
  /**
   * 评审 Spec §4.1 单一结论源 (P0-A): THE conclusion both surfaces print — score,
   * verdict, break-even, safety line, fixed cost, occupancy, scenarios and the one
   * data-confidence number. Derived by lib/iq/conclusion/conclusion.ts and nowhere
   * else. `.default(null)` so models stored before P0-A (and qa/fixtures/*.json)
   * still parse.
   */
  conclusion: conclusionSchema.nullable().default(null),
  /**
   * v4 §1.3 异常输入阻断: inputs that failed the sanity check. A flagged input
   * that the customer has not confirmed is NOT scored (its dimension reads
   * 待确认) and locks the verdict at CONDITIONAL_GO. `.default([])` so stored
   * models and fixtures still parse.
   */
  input_sanity: z.array(inputSanitySchema).default([]),
  /**
   * v4 §2 价值层: additive modules computed from the model, consumed by their
   * own pages. They never touch the six-dimension score or the conclusion
   * (§4.1 加法式接入). `.default({})` keeps stored models and fixtures parsing.
   */
  value_modules: z
    .object({
      rent_ceiling: rentCeilingSchema.nullable().default(null),
      robustness: robustnessSchema.nullable().default(null),
    })
    .default({ rent_ceiling: null, robustness: null }),
});

export type ReportModel = z.infer<typeof reportModelShape>;

/**
 * 评审 Spec §4.1 临时方案 (interim safety net, kept permanently): every parse of a
 * stored model — the print/PDF loader included — runs the conclusion guard, so a
 * model that drifted from its stored conclusion is rendered with the CONCLUSION's
 * numbers. The PDF can never print a recomputation the web page does not show.
 */
export const reportModelSchema = reportModelShape.transform((m): ReportModel => reconcileModelToConclusion(m));

export const REPORT_ENGINE_VERSION = '360.1.0';

/** Validate; throws ZodError with the offending path when the document is malformed. */
export function parseReportModel(raw: unknown): ReportModel {
  return reportModelSchema.parse(raw);
}
