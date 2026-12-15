/**
 * Narrative layer (研发提示词 Phase 5.4 + 附录 E + Phase 6 门槛 5/6).
 *
 * For each of the 15 pages the LLM is handed ONLY the page's JSON fragment
 * (`pageFragment`) and must return `{title, body, refs}` where every number is
 * followed by a `[src:path]` citation. Output is checked by NumberGuard plus
 * length / ref-path rules; a failure is fed back for ONE regeneration, and a
 * second failure falls back to the deterministic template (`templateNarrative`).
 * Nothing in here throws — any exception becomes a template fallback for that
 * page — so the paid report is always fully narrated.
 */
import { runIqProviderJson } from '@/lib/funnel/iq-provider-router';
import type { Locale } from '@/lib/i18n/locale';
import type { CostLedger } from '../data/types';
import type { ReportModel } from '../model/schema';
import { getDefaults } from '../params';
import { backfillValueModules } from '../engines/rent-ceiling';
import { hasLlmKey } from './llm';
import { numberGuard } from './number-guard';
import { bindingViolations } from './binding-guard';
import { PAGES, RISK_WORDING_RULE, localizedField, pageFragment, templateNarrative, type PageId } from './templates';

export type NarrativeTier = 'page' | 'summary';
/** Narrative language = the report language (en / zh / es). */
export type NarrativeLanguage = Locale;

export type NarrativeLlmRequest = { pageId: PageId; system: string; user: string; tier: NarrativeTier };
/** `provider` ("anthropic/claude-sonnet-5") is a side channel for the report's provenance column. */
export type NarrativeLlmResult = { title: string; body: string; refs: string[]; provider?: string };
export type NarrativeLlm = (req: NarrativeLlmRequest) => Promise<NarrativeLlmResult | null>;

export type NarrativeEntry = ReportModel['narrative'][string];

export interface GuardFailure {
  page: PageId;
  unmatched: string[];
  banned: string[];
}

export interface GenerateNarrativesResult {
  narrative: ReportModel['narrative'];
  /** deadline_pages: pages that got template prose because the invocation deadline was near. */
  stats: { llm_pages: number; template_pages: number; regenerated: number; guard_failures: GuardFailure[]; deadline_pages: number };
}

export interface GenerateNarrativesOptions {
  /** `undefined` → default router-backed LLM when a key exists; `null` → templates only. */
  llm?: NarrativeLlm | null;
  cost: CostLedger;
  env: (n: string) => string | null;
  language: NarrativeLanguage;
  /** Per-call budget (default 45 s). Applies to the default LLM and to a custom `llm`. */
  timeoutMs?: number;
  /** Pool size for page-tier calls (default 4). */
  concurrency?: number;
  /**
   * Epoch ms by which the pass must hand back (serverless invocation limit minus the
   * persist). A page whose model call could not finish before it gets its template
   * prose instead, so the pass returns — and saves — rather than being killed mid-way.
   */
  deadlineAt?: number;
  /**
   * v4 §1.5: the professional pass's visible increment. A digest of the deep /
   * web research and competitor insights the enrich stage gathered, appended to
   * every page prompt as extra evidence the prose may cite. The frozen numbers
   * are untouched — this only changes what the paragraphs can say.
   */
  evidence?: string | null;
}

const EVIDENCE_HEAD: Record<NarrativeLanguage, string> = {
  zh: '【补充证据（深度版）——以下为联网检索与评论分析摘要。可在相关段落引用并标注 [检索]；禁止据此改写任何已冻结数字；与 JSON 冲突时以 JSON 为准。】',
  en: '[ADDITIONAL EVIDENCE (in-depth edition) — a digest of web research and review analysis. Cite it where relevant, tagged [search]; never alter a frozen figure on its basis; the JSON wins on any conflict.]',
  es: '[EVIDENCIA ADICIONAL (edición a fondo): resumen de investigación web y análisis de reseñas. Cítala donde corresponda con la etiqueta [búsqueda]; nunca modifiques una cifra fija a partir de ella; el JSON prevalece ante cualquier conflicto.]',
}

/** Approximate per-call costs; Phase 7 refines them from token counts. */
export const NARRATIVE_COST_PAGE_USD = 0.004;
export const NARRATIVE_COST_SUMMARY_USD = 0.03;
// Output caps double as a physical length limit: ~1 token per CJK character.
export const NARRATIVE_MAX_TOKENS: Record<NarrativeTier, number> = { page: 420, summary: 950 };

const DEFAULT_TIMEOUT_MS = 45_000;
const DEFAULT_CONCURRENCY = 4;
/** Summary-tier pages (Claude quality path, wider body cap): the executive summary and the closing 总结与建议. */
export const SUMMARY_PAGES: readonly PageId[] = ['page_2', 'page_15'];
const isSummaryPage = (id: PageId) => SUMMARY_PAGES.includes(id);

/**
 * Length limits. The executive summary must carry three reasons, three risks
 * and the verbatim 签约前条件 on top of its two-to-three sentences, so its body
 * cap is wider than the per-page 120 (+overflow to 160) rule of 附录 E.
 */
export const NARRATIVE_LIMITS = {
  zh: { title: 28, body: { page: 200, summary: 560 } },
  en: { title: 12, body: { page: 160, summary: 360 } }, // words
  es: { title: 14, body: { page: 180, summary: 400 } }, // words (Spanish runs ~15 % longer than English)
} as const;

// ---------------------------------------------------------------------------
// Prompts (附录 E)
// ---------------------------------------------------------------------------

const SYSTEM_ZH =
  '你是 RestaurantIQ 的分析师，为中餐馆老板写选址报告。你只能使用下面 JSON 里的数字与事实，不得引入任何 JSON 之外的数字、地名、品牌或判断。' +
  '每个数字后面必须紧跟 [src:字段路径]（路径用点号，如 trade_area.rings.2.pop，不要用方括号下标）。输出 JSON：{"title": "≤28字、必须包含判断（如 覆盖/不足/偏高/可做）", "body": "≤120 个汉字（硬性上限，超出整段作废），两句到三句，写完数一遍字数", "refs": [字段路径数组]}。' +
  '禁用词：零竞争、空白（除非 competitors.void.is_void 为 true）、保守估计、大约、显著（修饰官方统计时）。语气：直接、给判断、不夸张、不安慰。' +
  '读者：写给餐饮老板看——大白话、具体数字、一个术语最多解释一次（用括号）、不用英文缩写、不出现字段名或圈层代号；判断要直接。' +
  '比率一律写成百分数（coverage_ratio 0.347 写「35%」，occupancy_cost_ratio 0.352 写「35.2%」，chinese_hh_share 0.09 写「9%」），不要写 0.347 这样的小数。' +
  'competitors.l1 为空且 guard_passed 为 true 时，表示搜索范围内确实没有同菜系餐厅（是一个发现，不是数据缺失），要写「N 英里内没有同菜系门店」，不得写「未获取」或「数据缺失」。';

const SYSTEM_ZH_SUMMARY =
  '本页是执行摘要：body 除两到三句结论外，还必须列出三条支持理由与三条风险（每条 ≤ 30 字、每条带 [src:字段路径] 引用），' +
  '并以「签约前条件：」开头逐字复制 score.conditions[].text_zh（用「；」分隔，不得改写任何数字或措辞；无条件时写「无」）。body 总长 ≤ 400 字。';

const SYSTEM_ZH_FINAL =
  '本页是报告最后一页、面向老板的总结：body 第一句直接给判断（可做 / 有条件可做 / 不建议）；' +
  '然后给三个决定性数字：需求覆盖率（demand.coverage_ratio）、占用成本比（finance.occupancy_cost_ratio）、综合评分（score.total），各带 [src:字段路径] 引用；' +
  '再以「签约前必须做的事：」开头逐字复制 score.conditions[].text_zh（用「；」分隔，不得改写任何数字或措辞；无条件时写「无」）；' +
  '最后列出更适合的替代菜系前三名（取 score.alternatives 中排在用户菜系之外的前三，带分数）与下一步三条（不要引入 JSON 之外的数字）。body 总长 ≤ 400 字。';

const SYSTEM_EN =
  'You are a RestaurantIQ analyst writing a site-selection report for a Chinese-restaurant owner. Use ONLY the numbers and facts in the JSON below; ' +
  'never introduce any number, place name, brand or judgement that is not in the JSON. Every number must be immediately followed by [src:field.path]. ' +
  'Output JSON: {"title": "≤ 12 words and it must state a verdict (e.g. covers / falls short / too high / viable)", "body": "≤ 120 words, two to three sentences", "refs": [array of field paths]}. ' +
  'Banned wording: "zero competition", "white space" / "gap" as a category void (unless competitors.void.is_void is true), "conservative estimate", "approximately", "significant" (when describing official statistics). ' +
  'Tone: direct, give a verdict, no hype, no reassurance. ' +
  'Reader: the restaurant owner — plain words, concrete numbers, explain a term at most once (in parentheses), no engine abbreviations, no field names or ring codes. ' +
  'Write ratios as percentages (coverage_ratio 0.347 → "35%", occupancy_cost_ratio 0.352 → "35.2%", chinese_hh_share 0.09 → "9%"), never as decimals. ' +
  'When competitors.l1 is empty and guard_passed is true there really is no same-cuisine restaurant in the search radius (a finding, not missing data): write "no same-cuisine restaurant within N miles", never "not available".';

const SYSTEM_EN_SUMMARY =
  'This page is the executive summary: besides the two-to-three-sentence conclusion, the body must list three supporting reasons and three risks (each ≤ 30 words, each with a [src:field.path] citation), ' +
  'and must start a line with "Pre-lease conditions:" followed by score.conditions[].text_en copied verbatim (separated by "; "; never rewrite a number or wording; write "none" when empty). Body ≤ 300 words.';

const SYSTEM_EN_FINAL =
  'This page is the closing summary for the owner: the first sentence states the verdict (viable / conditional / not recommended); ' +
  'then the three deciding numbers — demand coverage (demand.coverage_ratio), occupancy cost ratio (finance.occupancy_cost_ratio) and total score (score.total), each with a [src:field.path] citation; ' +
  'then a line starting with "Must do before signing:" followed by score.conditions[].text_en copied verbatim (separated by "; "; never rewrite a number or wording; write "none" when empty); ' +
  'finally the top three alternative cuisines (from score.alternatives, excluding the input cuisine, with scores) and three next steps (no numbers outside the JSON). Body ≤ 300 words.';

const SYSTEM_ES =
  'Eres analista de RestaurantIQ y escribes un informe de selección de local para el dueño de un restaurante chino. Usa SOLO las cifras y hechos del JSON siguiente; ' +
  'nunca introduzcas una cifra, un lugar, una marca o un juicio que no esté en el JSON. Cada cifra debe ir seguida inmediatamente de [src:ruta.del.campo] (ruta con puntos, p. ej. trade_area.rings.2.pop, sin corchetes). ' +
  'Devuelve JSON: {"title": "≤ 14 palabras y debe contener un veredicto (p. ej. cubre / no alcanza / demasiado alto / viable)", "body": "≤ 130 palabras, dos o tres frases", "refs": [lista de rutas de campo]}. ' +
  'Palabras prohibidas: "cero competencia", "sin competencia", "espacio en blanco" como hueco de categoría (salvo que competitors.void.is_void sea true), "estimación conservadora", "aproximadamente", "significativo" (al describir estadísticas oficiales). ' +
  'Tono: directo, con veredicto, sin exageraciones ni consuelos. ' +
  'Lector: el dueño del restaurante — lenguaje llano, cifras concretas, cada término técnico se explica una sola vez (entre paréntesis), sin abreviaturas en inglés, sin nombres de campos ni códigos de anillo. ' +
  'Las proporciones se escriben como porcentaje (coverage_ratio 0.347 → «35%», occupancy_cost_ratio 0.352 → «35,2%» se escribe 35.2%), nunca como decimal. ' +
  'Si competitors.l1 está vacío y guard_passed es true, no hay restaurantes de la misma cocina en el radio de búsqueda (es un hallazgo, no un dato faltante): escribe «sin locales de la misma cocina en N millas», nunca «no disponible».';

const SYSTEM_ES_SUMMARY =
  'Esta página es el resumen ejecutivo: además de la conclusión de dos o tres frases, el body debe enumerar tres razones a favor y tres riesgos (cada uno ≤ 30 palabras y con su cita [src:ruta.del.campo]), ' +
  'y debe incluir una línea que empiece por «Condiciones previas al contrato:» seguida de score.conditions[].text_es copiado literalmente (separado por «; »; nunca cambies una cifra ni una palabra; escribe «ninguna» si no hay). Body ≤ 330 palabras.';

const SYSTEM_ES_FINAL =
  'Esta página es el cierre para el dueño: la primera frase da el veredicto (viable / viable con condiciones / no viable); ' +
  'luego las tres cifras decisivas — cobertura de demanda (demand.coverage_ratio), ratio de costo de ocupación (finance.occupancy_cost_ratio) y puntuación global (score.total), cada una con su cita [src:ruta.del.campo]; ' +
  'después una línea que empiece por «Imprescindible antes de firmar:» seguida de score.conditions[].text_es copiado literalmente (separado por «; »; nunca cambies una cifra ni una palabra; escribe «ninguna» si no hay); ' +
  'por último las tres mejores cocinas alternativas (de score.alternatives, excluyendo la cocina elegida, con puntuación) y tres próximos pasos (sin cifras fuera del JSON). Body ≤ 330 palabras.';

const bandsText = (lang: NarrativeLanguage): string => {
  const d = getDefaults();
  const bands = d.cluster_score.bands;
  const names = lang === 'zh' ? ['冷启动', '低集聚', '集聚红利', '偏饱和', '饱和'] : lang === 'es' ? ['arranque en frío', 'baja aglomeración', 'dividendo de aglomeración', 'casi saturado', 'saturado'] : ['cold start', 'low cluster', 'cluster dividend', 'near saturated', 'saturated'];
  const b = bands.map(([lo, hi, s], i) => `${hi >= 999 ? `≥ ${lo}` : lo === hi ? `${lo}` : `${lo}–${hi}`} → ${names[i] ?? ''} ${s}`).join(', ');
  if (lang === 'zh') return `cluster_score 按 walk10 内 L1+L2 家数分档（${b}），再按 coverage_ratio ±${d.cluster_score.coverage_adjust}。`;
  if (lang === 'es') return `cluster_score se escalona por el número L1+L2 dentro de walk10 (${b}) y luego se ajusta ±${d.cluster_score.coverage_adjust} según coverage_ratio.`;
  return `cluster_score is banded by the L1+L2 count inside walk10 (${b}), then adjusted ±${d.cluster_score.coverage_adjust} by coverage_ratio.`;
};

/** Brief explanation of the ids and thresholds the LLM will see in the fragment. */
export function paramNotes(lang: NarrativeLanguage): string {
  const v = getDefaults().verdict;
  if (lang === 'zh') {
    return (
      '圈层 id：walk10 = 步行 10 分钟等时圈；drive5 / drive10 / drive15 = 车程 5 / 10 / 15 分钟等时圈；trade_area.primary_ring 为主商圈。' +
      'L1 = 同子菜系直接竞品，L2 = 其他中餐，L3 = 其他亚洲餐，L4 = 客流锚点。' +
      'coverage_ratio = 模型捕获月需求 ÷ 保本线，≥ 1 表示覆盖保本，< 1 表示不足。' +
      bandsText('zh') +
      `verdict：总分 ≥ ${v.go} 为 GO（可做），≥ ${v.conditional} 为 CONDITIONAL_GO（有条件可做），否则 NO_GO（不建议）。` +
      'null = 未获取，只能写「未获取」，不得估算。' +
      '写作时不要照抄字段名、圈层代号或英文缩写：walk10 写「步行 10 分钟范围」，drive5 / drive10 / drive15 写「开车 5 / 10 / 15 分钟范围」，' +
      'L1 写「同菜系竞品」，L2 写「其他中餐」，L3 写「其他亚洲餐」，L4 写「华人客流聚集点」，coverage_ratio 写「需求覆盖率」，occupancy_cost_ratio 写「占用成本比」，' +
      'cluster_score 写「集聚分」，huff 写「需求分流模型」，benchmark_revenue_band 的 p25 / median / p75 写「低位 / 中位 / 高位」，hhi 写「集中度」，confidence 写「数据完整度」，capex 写「开办投入（装修与设备）」；GO / CONDITIONAL_GO / NO_GO 写「可做 / 有条件可做 / 不建议」。' +
      RENT_NOTE.zh +
      // 评审 Spec §4.5 叙事与数字对齐 (P1-b): one rule, shared with the templates and the funnel prompts.
      ' ' +
      RISK_WORDING_RULE.zh
    );
  }
  if (lang === 'es') {
    return (
      'Ids de anillo: walk10 = isócrona de 10 minutos a pie; drive5 / drive10 / drive15 = isócronas de 5 / 10 / 15 minutos en coche; trade_area.primary_ring es la zona principal. ' +
      'L1 = competidores directos (misma subcocina), L2 = otros restaurantes chinos, L3 = otros asiáticos, L4 = anclas de tráfico. ' +
      'coverage_ratio = demanda mensual captada ÷ punto de equilibrio; ≥ 1 cubre el equilibrio, < 1 no alcanza. ' +
      bandsText('es') +
      ` verdict: total ≥ ${v.go} es GO (viable), ≥ ${v.conditional} es CONDITIONAL_GO (viable con condiciones), si no NO_GO (no viable). ` +
      'null = no disponible: escribe «no disponible», nunca estimes. ' +
      'Al redactar no copies nombres de campo, códigos de anillo ni abreviaturas en inglés: walk10 se escribe «área a 10 minutos a pie», drive5 / drive10 / drive15 «área a 5 / 10 / 15 minutos en coche», ' +
      'L1 «competidores de la misma cocina», L2 «otros restaurantes chinos», L3 «otros restaurantes asiáticos», L4 «anclas de la comunidad china», coverage_ratio «cobertura de demanda», occupancy_cost_ratio «ratio de costo de ocupación», ' +
      'cluster_score «puntuación de aglomeración», huff «modelo de reparto de demanda», p25 / median / p75 de benchmark_revenue_band «bajo / mediano / alto», hhi «concentración», confidence «integridad de datos», capex «inversión inicial (obra y equipo)»; GO / CONDITIONAL_GO / NO_GO se escriben «viable / viable con condiciones / no viable». ' +
      RENT_NOTE.es +
      // 评审 Spec §4.5 叙事与数字对齐 (P1-b): one rule, shared with the templates and the funnel prompts.
      ' ' +
      RISK_WORDING_RULE.es
    );
  }
  return (
    'Ring ids: walk10 = 10-minute walk isochrone; drive5 / drive10 / drive15 = 5 / 10 / 15-minute drive isochrones; trade_area.primary_ring is the primary trade area. ' +
    'L1 = direct competitors (same sub-cuisine), L2 = other Chinese restaurants, L3 = other Asian, L4 = traffic anchors. ' +
    'coverage_ratio = captured monthly demand ÷ break-even; ≥ 1 covers break-even, < 1 falls short. ' +
    bandsText('en') +
    ` verdict: total ≥ ${v.go} is GO, ≥ ${v.conditional} is CONDITIONAL_GO, otherwise NO_GO. ` +
    'null = not available: write "not available", never estimate. ' +
    'Never copy field names, ring ids or engine abbreviations into the prose: walk10 is "the 10-minute walk area", drive5 / drive10 / drive15 are "the 5 / 10 / 15-minute drive area", ' +
    'L1 is "same-cuisine competitors", L2 "other Chinese restaurants", L3 "other Asian restaurants", L4 "Chinese-community anchors", coverage_ratio "demand coverage", occupancy_cost_ratio "occupancy cost ratio", ' +
    'cluster_score "cluster score", huff "the demand-split model", p25 / median / p75 of benchmark_revenue_band "low / median / high", hhi "concentration", confidence "data completeness", capex "start-up investment (build-out and equipment)"; GO / CONDITIONAL_GO / NO_GO are "GO / CONDITIONAL GO / NO GO". ' +
    RENT_NOTE.en +
    // 评审 Spec §4.5 叙事与数字对齐 (P1-b): one rule, shared with the templates and the funnel prompts.
    ' ' +
    RISK_WORDING_RULE.en
  );
}

/**
 * What `finance.rent_excluded` means for the prose. Always part of the
 * parameter notes; repeated as a standalone instruction on pages whose fragment
 * carries the flag set to true (see `fragmentRentExcluded`).
 */
export const RENT_NOTE: Record<NarrativeLanguage, string> = {
  zh:
    'finance.rent_excluded 为 true 表示用户没有提供月租：本报告没有假设任何租金，finance.fixed_cost.rent 为 null，固定成本、保本线、安全线、需求覆盖率都不含租金。' +
    '写到保本线、安全线或需求覆盖率时必须注明「不含租金」；必须写明「未提供月租」；绝不能写出任何租金金额、租金占比或占用成本比（它们不在 JSON 里）。' +
    'finance.max_rent_for_10pct_usd 是按 10% 占用成本反推的月租上限，可以引用并建议用户补充实际月租后重新生成。',
  en:
    'finance.rent_excluded = true means the customer did not provide a monthly rent: this report assumes no rent, finance.fixed_cost.rent is null, and fixed cost, break-even, safety line and demand coverage all EXCLUDE rent. ' +
    'Whenever you mention break-even, the safety line or demand coverage you must say "(excluding rent)"; you must say the rent was not provided; and you must never state any rent figure, rent share or occupancy cost ratio (none is in the JSON). ' +
    'finance.max_rent_for_10pct_usd is the monthly rent ceiling at a 10% occupancy cost — you may cite it and tell the owner to add the actual rent and regenerate.',
  es:
    'finance.rent_excluded = true significa que el cliente no indicó el alquiler mensual: este informe no asume ningún alquiler, finance.fixed_cost.rent es null y el costo fijo, el punto de equilibrio, la línea de seguridad y la cobertura de demanda se calculan SIN renta. ' +
    'Siempre que menciones el punto de equilibrio, la línea de seguridad o la cobertura de demanda debes escribir «(sin renta)»; debes decir que no se indicó el alquiler; y nunca debes escribir una cifra de alquiler, una cuota de alquiler ni un ratio de costo de ocupación (no están en el JSON). ' +
    'finance.max_rent_for_10pct_usd es el tope de alquiler mensual con un costo de ocupación del 10%: puedes citarlo y pedir al dueño que indique el alquiler real y vuelva a generar el informe.',
};

/** True when the page fragment says no rent was provided (`finance.rent_excluded` as a key or inside `finance`). */
export function fragmentRentExcluded(fragment: Record<string, unknown>): boolean {
  if (fragment['finance.rent_excluded'] === true) return true;
  const fin = fragment.finance;
  return Boolean(fin && typeof fin === 'object' && (fin as { rent_excluded?: unknown }).rent_excluded === true);
}

/** Standalone instruction appended to the user prompt of a no-rent page. */
const RENT_INSTRUCTION: Record<NarrativeLanguage, string> = {
  zh: '注意：本报告未提供月租（finance.rent_excluded = true）。保本线 / 安全线 / 需求覆盖率一律写「不含租金」，写明「未提供月租」，不得出现任何租金金额或占用成本比。',
  en: 'Note: no monthly rent was provided for this report (finance.rent_excluded = true). Label every break-even / safety line / demand coverage figure "(excluding rent)", say the rent was not provided, and never state a rent figure or an occupancy cost ratio.',
  es: 'Atención: en este informe no se indicó el alquiler mensual (finance.rent_excluded = true). Escribe «(sin renta)» junto a cada punto de equilibrio / línea de seguridad / cobertura de demanda, di que no se indicó el alquiler y nunca escribas una cifra de alquiler ni un ratio de costo de ocupación.',
};

/**
 * Spanish narratives copy conditions verbatim from `text_es`, which the engine
 * does not emit; add it to every condition object in the fragment (page 2, 11,
 * 13 and 15 carry `score` or `score.conditions`).
 */
export function withSpanishConditions(fragment: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...fragment };
  const localize = (list: unknown) =>
    Array.isArray(list) ? list.map((c) => (c && typeof c === 'object' ? { ...(c as Record<string, unknown>), text_es: localizedField((c as { text_zh?: string }).text_zh, (c as { text_en?: string }).text_en, 'es') } : c)) : list;
  if (out.score && typeof out.score === 'object' && Array.isArray((out.score as { conditions?: unknown }).conditions)) {
    out.score = { ...(out.score as Record<string, unknown>), conditions: localize((out.score as { conditions: unknown }).conditions) };
  }
  if (Array.isArray(out['score.conditions'])) out['score.conditions'] = localize(out['score.conditions']);
  return out;
}

/** The verbatim condition strings a summary page must copy, in the narrative language. */
export function conditionTexts(model: Pick<ReportModel, 'score'>, lang: NarrativeLanguage): string[] {
  return (model.score?.conditions ?? []).map((c) => (lang === 'zh' ? c.text_zh : lang === 'en' ? c.text_en : localizedField(c.text_zh, c.text_en, 'es')));
}

export function buildNarrativePrompts(pageId: PageId, fragment: Record<string, unknown>, lang: NarrativeLanguage): { system: string; user: string; tier: NarrativeTier } {
  const spec = PAGES.find((p) => p.id === pageId)!;
  const tier: NarrativeTier = isSummaryPage(pageId) ? 'summary' : 'page';
  const P = lang === 'zh' ? { base: SYSTEM_ZH, summary: SYSTEM_ZH_SUMMARY, final: SYSTEM_ZH_FINAL } : lang === 'es' ? { base: SYSTEM_ES, summary: SYSTEM_ES_SUMMARY, final: SYSTEM_ES_FINAL } : { base: SYSTEM_EN, summary: SYSTEM_EN_SUMMARY, final: SYSTEM_EN_FINAL };
  const suffix = tier !== 'summary' ? '' : pageId === 'page_15' ? P.final : P.summary;
  const system = `${P.base}${suffix ? ` ${suffix}` : ''}`;
  const frag = lang === 'es' ? withSpanishConditions(fragment) : fragment;
  const base =
    lang === 'zh'
      ? `页面 = ${pageId}（${spec.zh}/${spec.en}）；页面 JSON 片段 = ${JSON.stringify(frag)}；参数说明 = ${paramNotes('zh')}`
      : lang === 'es'
        ? `página = ${pageId} (${spec.es}/${spec.en}); fragmento JSON de la página = ${JSON.stringify(frag)}; notas de parámetros = ${paramNotes('es')}`
        : `page = ${pageId} (${spec.en}); page JSON fragment = ${JSON.stringify(frag)}; parameter notes = ${paramNotes('en')}`;
  const user = fragmentRentExcluded(frag) ? `${base}\n${RENT_INSTRUCTION[lang]}` : base;
  return { system, user, tier };
}

// ---------------------------------------------------------------------------
// Guard (NumberGuard + length + ref paths + summary conditions)
// ---------------------------------------------------------------------------

export interface NarrativeCheck {
  ok: boolean;
  /** Human-readable problems in the report language — appended to the regen prompt. */
  reasons: string[];
  unmatched: string[];
  banned: string[];
}

const cjkLen = (s: string) => [...s.trim()].length;
const wordLen = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** Guard feedback in the report language (fed back to the LLM on regeneration). */
const REASONS: Record<NarrativeLanguage, { emptyTitle: string; longTitle: (n: number) => string; emptyBody: string; longBody: (n: number) => string; number: (n: string) => string; banned: (b: string) => string; missingRefs: string; badRef: (r: string) => string; conditions: (m: string[]) => string }> = {
  zh: {
    emptyTitle: '标题为空',
    longTitle: (n) => `标题超过 ${n} 字`,
    emptyBody: '正文为空',
    longBody: (n) => `正文超过 ${n} 字`,
    number: (n) => `数字 ${n} 不在 JSON 中`,
    banned: (b) => `含禁用词 ${b}`,
    missingRefs: '缺少 [src:]',
    badRef: (r) => `引用路径 ${r} 不在 JSON 中`,
    conditions: (m) => `签约前条件未逐字复制：${m.join('；')}`,
  },
  en: {
    emptyTitle: 'title is empty',
    longTitle: (n) => `title exceeds ${n} words`,
    emptyBody: 'body is empty',
    longBody: (n) => `body exceeds ${n} words`,
    number: (n) => `number ${n} is not in the JSON`,
    banned: (b) => `contains banned word ${b}`,
    missingRefs: 'missing [src:] citations',
    badRef: (r) => `cited path ${r} is not in the JSON`,
    conditions: (m) => `pre-lease conditions not copied verbatim: ${m.join('; ')}`,
  },
  es: {
    emptyTitle: 'el título está vacío',
    longTitle: (n) => `el título supera ${n} palabras`,
    emptyBody: 'el body está vacío',
    longBody: (n) => `el body supera ${n} palabras`,
    number: (n) => `la cifra ${n} no está en el JSON`,
    banned: (b) => `contiene la palabra prohibida ${b}`,
    missingRefs: 'faltan citas [src:]',
    badRef: (r) => `la ruta citada ${r} no está en el JSON`,
    conditions: (m) => `las condiciones previas no se copiaron literalmente: ${m.join('; ')}`,
  },
};

/** "[src:trade_area.rings[2].pop]" → "trade_area.rings.2.pop" */
export function normalizeRef(ref: string): string {
  return ref
    .trim()
    .replace(/^\[?\s*src:\s*/i, '')
    .replace(/\]$/, '')
    .replace(/\[(\d+)\]/g, '.$1')
    .replace(/^\.+|\.+$/g, '');
}

/** A ref resolves when it is a fragment key, a path under one, or a parent of one. */
export function refExists(ref: string, fragment: Record<string, unknown>): boolean {
  if (!ref) return false;
  for (const key of Object.keys(fragment)) {
    if (ref === key) return fragment[key] !== undefined;
    if (key.startsWith(ref + '.')) return true;
    if (ref.startsWith(key + '.')) {
      let cur: unknown = fragment[key];
      for (const part of ref.slice(key.length + 1).split('.')) {
        if (cur && typeof cur === 'object') cur = (cur as Record<string, unknown>)[part];
        else return false;
      }
      return cur !== undefined;
    }
  }
  return false;
}

function citationsIn(text: string): string[] {
  // Allow one level of index brackets inside the path: [src:audience.segments[3].share]
  return [...text.matchAll(/\[src:((?:[^\[\]]|\[[^\[\]]*\])+)\]/g)].map((m) => normalizeRef(m[1]));
}

export function checkNarrative(
  out: { title: string; body: string; refs: string[] },
  fragment: Record<string, unknown>,
  opts: { isVoid: boolean; language: NarrativeLanguage; tier: NarrativeTier; conditions?: string[] },
): NarrativeCheck {
  const zh = opts.language === 'zh';
  const R = REASONS[opts.language];
  const reasons: string[] = [];
  const title = (out.title ?? '').trim();
  const body = (out.body ?? '').trim();
  const lim = NARRATIVE_LIMITS[opts.language];

  if (!title) reasons.push(R.emptyTitle);
  else if (zh ? cjkLen(title) > lim.title : wordLen(title) > lim.title) reasons.push(R.longTitle(lim.title));
  if (!body) reasons.push(R.emptyBody);
  else {
    const max = lim.body[opts.tier];
    if (zh ? cjkLen(body) > max : wordLen(body) > max) reasons.push(R.longBody(max));
  }

  const frag = opts.language === 'es' ? withSpanishConditions(fragment) : fragment;
  const g = numberGuard(`${title} ${body}`, frag, { isVoid: opts.isVoid, lang: opts.language });
  for (const n of g.unmatched) reasons.push(R.number(n));
  for (const b of g.banned) reasons.push(R.banned(b));
  if (g.missing_refs) reasons.push(R.missingRefs);

  const badRefs = new Set<string>();
  for (const r of [...(Array.isArray(out.refs) ? out.refs : []).map((x) => normalizeRef(String(x))), ...citationsIn(`${title} ${body}`)]) {
    if (!refExists(r, frag)) badRefs.add(r);
  }
  for (const r of badRefs) reasons.push(R.badRef(r));

  if (opts.tier === 'summary' && opts.conditions?.length) {
    const missing = opts.conditions.filter((c) => c.trim() && !body.includes(c.trim()));
    if (missing.length) reasons.push(R.conditions(missing));
  }

  return { ok: reasons.length === 0, reasons, unmatched: [...g.unmatched, ...[...badRefs].map((r) => `ref:${r}`)], banned: g.banned };
}

// ---------------------------------------------------------------------------
// Default LLM (provider router)
// ---------------------------------------------------------------------------

function parseLlmOutput(data: unknown): { title: string; body: string; refs: string[] } | null {
  if (!data || typeof data !== 'object') return null;
  let d = data as Record<string, unknown>;
  // tolerate a wrapper like {"narrative": {...}} / {"output": {...}}
  if (typeof d.title !== 'string' && typeof d.body !== 'string') {
    const inner = Object.values(d).find((v) => v && typeof v === 'object' && typeof (v as Record<string, unknown>).body === 'string');
    if (!inner) return null;
    d = inner as Record<string, unknown>;
  }
  if (typeof d.title !== 'string' || typeof d.body !== 'string') return null;
  const refs = Array.isArray(d.refs) ? d.refs.filter((r): r is string => typeof r === 'string') : [];
  return { title: d.title, body: d.body, refs };
}

/** Page tier → 'iq_partial' on the fast model; summary tier → 'iq_full' (Claude quality path). */
export function defaultNarrativeLlm(timeoutMs = DEFAULT_TIMEOUT_MS): NarrativeLlm {
  return async (req) => {
    const res = await runIqProviderJson<Record<string, unknown>>({
      task: req.tier === 'summary' ? 'iq_full' : 'iq_partial',
      fastModel: req.tier === 'page',
      system: req.system,
      user: req.user,
      maxTokens: NARRATIVE_MAX_TOKENS[req.tier],
      timeoutMs,
    });
    if (!res) return null;
    const parsed = parseLlmOutput(res.data);
    return parsed ? { ...parsed, provider: `${res.provider}/${res.model}` } : null;
  };
}

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

async function runPool<T>(items: T[], size: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(size, items.length)) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

/** The narrative stored on the model, or the deterministic template (in `lang`, default the model's language) when absent. */
export function narrativeForPage(model: ReportModel, pageId: PageId, lang?: NarrativeLanguage): NarrativeEntry {
  return model.narrative?.[pageId] ?? templateNarrative(model, pageId, lang);
}

export async function generateNarratives(input: ReportModel, opts: GenerateNarrativesOptions): Promise<GenerateNarrativesResult> {
  const model = backfillValueModules(input); // stored models from before v4 S1 carry no value_modules
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const llm: NarrativeLlm | null = opts.llm === null ? null : (opts.llm ?? (hasLlmKey(opts.env) ? defaultNarrativeLlm(timeoutMs) : null));
  const lang = opts.language;
  const zh = lang === 'zh';
  const isVoid = Boolean(model.competitors?.void?.is_void);
  const conditions = conditionTexts(model, lang);

  const narrative: ReportModel['narrative'] = {};
  const stats: GenerateNarrativesResult['stats'] = { llm_pages: 0, template_pages: 0, regenerated: 0, guard_failures: [], deadline_pages: 0 };

  const fallback = (pageId: PageId, reason: string) => {
    narrative[pageId] = { ...templateNarrative(model, pageId, lang), guard: `template_fallback:${reason.slice(0, 200)}` };
    stats.template_pages += 1;
    if (reason === 'deadline') stats.deadline_pages += 1;
  };

  const generatePage = async (pageId: PageId): Promise<void> => {
    if (!llm) return fallback(pageId, 'no_llm');
    if (opts.deadlineAt != null && Date.now() + 5_000 > opts.deadlineAt) return fallback(pageId, 'deadline');
    let fragment: Record<string, unknown>;
    let prompts: ReturnType<typeof buildNarrativePrompts>;
    try {
      fragment = pageFragment(model, pageId);
      prompts = buildNarrativePrompts(pageId, fragment, lang);
    } catch (e) {
      return fallback(pageId, `prompt_error:${e instanceof Error ? e.message : String(e)}`);
    }
    const { system, tier } = prompts;
    const evidence = opts.evidence?.trim();
    const user = evidence ? `${prompts.user}\n\n${EVIDENCE_HEAD[lang]}\n${evidence}` : prompts.user;
    const pageN = pageId.replace('page_', '');
    let feedback: string | null = null;
    let lastReason = 'unknown';

    for (let attempt = 0; attempt < 2; attempt++) {
      const userPrompt = feedback ? `${user}\n${zh ? '上一次输出的问题：' : lang === 'es' ? 'Problemas de la salida anterior: ' : 'Problems with the previous output: '}${feedback}` : user;
      let res: NarrativeLlmResult | null;
      try {
        opts.cost.add('llm', tier === 'summary' ? NARRATIVE_COST_SUMMARY_USD : NARRATIVE_COST_PAGE_USD, `narrative page_${pageN}${attempt ? ' regen' : ''}`);
        const left = opts.deadlineAt != null ? opts.deadlineAt - Date.now() : timeoutMs;
        if (opts.deadlineAt != null && left < 5_000) {
          lastReason = 'deadline';
          break;
        }
        res = await withTimeout(Promise.resolve(llm({ pageId, system, user: userPrompt, tier })), Math.min(timeoutMs, left));
      } catch (e) {
        lastReason = `llm_error:${e instanceof Error ? e.message : String(e)}`;
        break;
      }
      if (!res || typeof res !== 'object') {
        lastReason = 'llm_null';
        break;
      }
      let check: NarrativeCheck;
      try {
        check = checkNarrative(res, fragment, { isVoid, language: lang, tier, conditions });
      } catch (e) {
        lastReason = `guard_error:${e instanceof Error ? e.message : String(e)}`;
        break;
      }
      // 审计整改 P0: a count bound to the wrong radius ("0.5 英里内 29 家" for a 5-mile pool) is as wrong as a wrong number.
      if (check.ok) {
        const bound = bindingViolations(`${res.title} ${res.body}`, model, lang);
        if (bound.length) {
          check = { ...check, ok: false, reasons: [...check.reasons, `binding:${bound.map((b) => `${b.count}@${b.radius_mi}`).join(',')}`] };
        }
      }
      if (check.ok) {
        const refs = [...new Set((Array.isArray(res.refs) ? res.refs : []).map((r) => normalizeRef(String(r))))];
        narrative[pageId] = {
          title: res.title.trim(),
          body: res.body.trim(),
          refs,
          ...(res.provider ? { provider: res.provider } : {}),
          guard: attempt === 0 ? 'ok' : 'ok_after_regen',
        };
        stats.llm_pages += 1;
        return;
      }
      stats.guard_failures.push({ page: pageId, unmatched: check.unmatched, banned: check.banned });
      lastReason = `guard:${check.reasons.join(' / ')}`;
      if (attempt === 0) {
        feedback = check.reasons.join(' / ');
        stats.regenerated += 1;
      }
    }
    fallback(pageId, lastReason);
  };

  const pageIds = PAGES.map((p) => p.id);
  const others = pageIds.filter((id) => !isSummaryPage(id));
  try {
    await runPool(others, opts.concurrency ?? DEFAULT_CONCURRENCY, generatePage);
    // summary pages last, one at a time (Claude quality path): page_2 then page_15
    for (const id of SUMMARY_PAGES) await generatePage(id);
  } catch (e) {
    // generatePage never throws, but the report must be narrated regardless.
    console.warn('[iq360/narrative] unexpected failure', e);
  }
  for (const id of pageIds) if (!narrative[id]) fallback(id, 'unexpected');

  return { narrative, stats };
}
