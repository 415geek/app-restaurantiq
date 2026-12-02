/**
 * Paywall "locked" lines on /iq/result — aligned with paid report schema sections
 * (see components/iq/ReportContent.tsx + lib/funnel/iq-full-report-schema.ts).
 */
import { type Locale, pick } from '@/lib/i18n/locale';

/** @deprecated Use `Locale` from `@/lib/i18n/locale`; kept as an alias for existing imports. */
export type IqLocale = Locale;

const LOCKED_ITEMS: Record<Locale, string[]> = {
  en: [
    'Your rent ceiling: the most this site can carry, and how far the asking rent is above it',
    'Break-even monthly sales + 3 revenue scenarios (turns/ticket math shown)',
    'Named competitors within ~1 mi + threat tiers + whitespace map',
    '10+ pre-lease checklist items (hood, gas, ADA, grease trap, etc.)',
    'Risk matrix: probability × $ impact × trigger × mitigation (5 rows)',
    'Red-team check: does the verdict survive 5 weightings, what would overturn it, stress test',
    'Alternative corridors with specific listings (address, sqft, rent)',
    'PDF export + full six-layer risk audit & 90-day action plan',
  ],
  zh: [
    '租金上限：这个铺位最多该出多少租金，房东要价高出多少',
    '保本营业额与三场景月营收（含翻台/客单价假设，可核对公式）',
    '1 英里内真店名竞对 + 威胁等级 + 空白地图',
    '签租前 10+ 项合规清单（排 hood / 燃气 / ADA 等致命项）',
    '风险概率 × 美元影响 × 触发条件 × 对冲动作（5 条）',
    '红队复核：换 5 套权重结论是否不变、什么会推翻结论、压力测试',
    '替代走廊具体铺位（地址、面积、月租、亮点）',
    'PDF 导出 + 完整六层风险审计与 90 天作战图',
  ],
  es: [
    'Tu tope de alquiler: lo máximo que soporta este local y cuánto lo supera el alquiler pedido',
    'Ventas mensuales de equilibrio + 3 escenarios de ingresos (cálculo de rotaciones/ticket visible)',
    'Competidores con nombre real a ~1 milla + niveles de amenaza + mapa de espacios en blanco',
    'Más de 10 puntos de verificación previos al contrato (campana, gas, ADA, trampa de grasa, etc.)',
    'Matriz de riesgos: probabilidad × impacto en $ × detonante × mitigación (5 filas)',
    'Revisión adversarial: ¿resiste el veredicto 5 ponderaciones?, qué lo cambiaría, prueba de estrés',
    'Corredores alternativos con locales concretos (dirección, pies cuadrados, renta)',
    'Exportación a PDF + auditoría de riesgo completa de seis capas y plan de acción de 90 días',
  ],
};

export function getIqPaywallLockedItems(locale: Locale): string[] {
  return pick(locale, LOCKED_ITEMS);
}
