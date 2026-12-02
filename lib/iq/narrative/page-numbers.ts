/**
 * The page order of the 360° document — the ONE place a page number comes from.
 *
 * Every "see page N" in the dictionaries and the template narratives is written
 * against the page id (`第 §page_11 页`) and resolved through this list at load
 * time, so inserting a page (the rent ceiling, the robustness page) can never
 * leave a stale cross-reference behind (审计 §7: 页码错位).
 *
 * Dependency-free on purpose: imported by both the narrative templates and the
 * render dictionaries (which must stay client-safe).
 */
export const PAGE_ORDER = [
  'page_1',
  'page_rent',
  'page_2',
  'page_3',
  'page_4',
  'page_5',
  'page_6',
  'page_7',
  'page_8',
  'page_9',
  'page_10',
  'page_11',
  'page_12',
  'page_robust',
  'page_13',
  'page_14',
  'page_15',
] as const;

export type PageOrderId = (typeof PAGE_ORDER)[number];

/** 1-based page number of a page id (0 when unknown — never printed). */
export function pageNumber(id: string): number {
  return PAGE_ORDER.indexOf(id as PageOrderId) + 1;
}

/**
 * Resolve `§page_X` tokens to printed numbers. The legacy numeric references
 * (`第 11 页`, `page 11`, `página 11`, and ranges `第 3–4 页`) are taken as the
 * original 15-page ids (`page_11` …) and resolved the same way.
 */
export function resolvePageRefs(text: string): string {
  const num = (raw: string) => {
    const n = pageNumber(`page_${raw}`);
    return n > 0 ? String(n) : raw;
  };
  return text
    .replace(/§(page_[a-z0-9_]+)/g, (_, id: string) => String(pageNumber(id) || '?'))
    .replace(/第 (\d+)(?:–(\d+))? 页/g, (_, a: string, b?: string) => `第 ${num(a)}${b ? `–${num(b)}` : ''} 页`)
    .replace(/\bpages? (\d+)(?:–(\d+))?\b/g, (m, a: string, b?: string) => `${m.startsWith('pages') ? 'pages' : 'page'} ${num(a)}${b ? `–${num(b)}` : ''}`)
    .replace(/\bPages? (\d+)(?:–(\d+))?\b/g, (m, a: string, b?: string) => `${m.startsWith('Pages') ? 'Pages' : 'Page'} ${num(a)}${b ? `–${num(b)}` : ''}`)
    .replace(/\bpáginas? (\d+)(?:–(\d+))?\b/g, (m, a: string, b?: string) => `${m.startsWith('páginas') ? 'páginas' : 'página'} ${num(a)}${b ? `–${num(b)}` : ''}`)
    .replace(/\bpág\. (\d+)(?:–(\d+))?/g, (_, a: string, b?: string) => `pág. ${num(a)}${b ? `–${num(b)}` : ''}`);
}

/** Deep-map every string in a dictionary through resolvePageRefs (used once at module load). */
export function resolvePageRefsDeep<T>(value: T): T {
  if (typeof value === 'string') return resolvePageRefs(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => resolvePageRefsDeep(v)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = resolvePageRefsDeep(v);
    return out as T;
  }
  return value;
}
