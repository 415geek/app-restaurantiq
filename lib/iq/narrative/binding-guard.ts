/**
 * BindingGuard (审计整改 P0, 2026-12-10): a number may be right and still be
 * bound to the wrong thing. The NumberGuard checks that every figure in a
 * narrative exists somewhere in the page's data; it let through "0.5 英里内已有
 * 29 家同菜系餐厅" (29 is the 5-mile pool, 0.5 mi is the walk ring) and
 * "步行 10 分钟范围内同菜系与其他中餐共 447 家" (447 is the 5-mile total; the
 * walk ring holds 21). This guard reads the (radius, count) pairs a sentence
 * asserts and checks each against the counts the model actually holds at that
 * radius. A narrative that fails falls back to the deterministic template.
 */
import type { Locale } from '@/lib/i18n/locale';
import type { ReportModel } from '../model/schema';

export interface BindingViolation {
  radius_mi: number | 'walk10';
  count: number;
  allowed: number[];
  text: string;
}

type Pair = { radius: number | 'walk10'; count: number; text: string };

const RE: Record<Locale, RegExp[]> = {
  zh: [
    /(\d+(?:\.\d+)?)\s*英里(?:直线)?(?:半径)?(?:范围)?(?:以)?内(?:已|还|共|就)?有?[^，。；]{0,12}?(\d+)\s*家/g,
    /步行\s*10\s*分钟(?:范围)?(?:以)?内[^，。；]{0,16}?(\d+)\s*家/g,
  ],
  en: [
    /within\s+(?:a\s+)?(\d+(?:\.\d+)?)[- ]miles?[^.;,]{0,40}?\b(\d+)\b/gi,
    /\b(\d+)\b[^.;,]{0,40}?within\s+(?:a\s+)?(\d+(?:\.\d+)?)[- ]miles?/gi,
    /within\s+a\s+10-minute\s+walk[^.;,]{0,40}?\b(\d+)\b/gi,
    /\b(\d+)\b[^.;,]{0,40}?within\s+a\s+10-minute\s+walk/gi,
  ],
  es: [
    /a\s+(\d+(?:\.\d+)?)\s+millas?[^.;,]{0,40}?\b(\d+)\b/gi,
    /\b(\d+)\b[^.;,]{0,40}?a\s+(\d+(?:\.\d+)?)\s+millas?/gi,
    /a\s+10\s+minutos\s+a\s+pie[^.;,]{0,40}?\b(\d+)\b/gi,
    /\b(\d+)\b[^.;,]{0,40}?a\s+10\s+minutos\s+a\s+pie/gi,
  ],
};

function pairsIn(text: string, lang: Locale): Pair[] {
  const out: Pair[] = [];
  const list = RE[lang];
  list.forEach((re, i) => {
    for (const m of text.matchAll(re)) {
      const walkRule = lang === 'zh' ? i === 1 : i >= 2;
      if (walkRule) {
        out.push({ radius: 'walk10', count: Number(m[1]), text: m[0] });
        continue;
      }
      // Rule order within a language: radius-first patterns come first, count-first second.
      const countFirst = lang !== 'zh' && i === 1;
      const radius = Number(countFirst ? m[2] : m[1]);
      const count = Number(countFirst ? m[1] : m[2]);
      if (Number.isFinite(radius) && Number.isFinite(count)) out.push({ radius, count, text: m[0] });
    }
  });
  return out;
}

type CountsModel = Pick<ReportModel, 'competitors' | 'trade_area'>;

/** The counts the model holds at a radius; empty when the radius is not one the model reports on (then nothing is claimed). */
export function allowedCountsAt(m: CountsModel, radius: number | 'walk10'): number[] {
  const c = m.competitors;
  const walkCounts = [c.walk10_l1_l2_count];
  if (radius === 'walk10') return walkCounts;
  const near = (a: number | null | undefined, b: number) => a != null && Math.abs(a - b) < 0.06;
  const walkRing = m.trade_area.rings.find((r) => r.id === 'walk10');
  if (near(walkRing?.radius_mi, radius)) return walkCounts;
  const primary = m.trade_area.rings.find((r) => r.id === m.trade_area.primary_ring);
  const primaryCounts = c.counts.primary_ring != null ? [c.counts.primary_ring] : [];
  const pool = c.pool_radius_mi ?? null;
  const poolCounts = [c.counts.direct, c.counts.same_category, c.counts.total, c.counts.l3, c.counts.anchors, c.l1.length, c.l2_count];
  if (near(pool, radius)) return [...poolCounts, ...(near(primary?.radius_mi, radius) ? primaryCounts : [])];
  if (near(primary?.radius_mi, radius)) return primaryCounts.length ? primaryCounts : poolCounts;
  // Any other ring the model reports: no store count is held there, so a count claimed there cannot be verified.
  const ring = m.trade_area.rings.find((r) => near(r.radius_mi, radius));
  return ring ? [] : [-1];
}

/** (radius, count) claims in `text` that the model does not hold. An empty array means the prose binds its counts correctly. */
export function bindingViolations(text: string, m: CountsModel, lang: Locale): BindingViolation[] {
  const out: BindingViolation[] = [];
  for (const p of pairsIn(text, lang)) {
    const allowed = allowedCountsAt(m, p.radius);
    if (allowed.length === 1 && allowed[0] === -1) continue; // radius unknown to the model: not judged
    if (!allowed.includes(p.count)) out.push({ radius_mi: p.radius, count: p.count, allowed, text: p.text });
  }
  return out;
}
