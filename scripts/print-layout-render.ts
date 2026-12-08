/**
 * Print-layout harness, step 1: render a fixture model to standalone HTML with
 * the print stylesheet and the self-hosted fonts, no Next server needed.
 *
 *   npx tsx scripts/print-layout-render.ts <fixture> [outDir]
 *   node scripts/print-layout-measure.mjs <fixture> zh,en,es [outDir]   # clearance per page + PDF
 *   python3 scripts/pdf-text-overlap.py <outDir>/<fixture>-zh.pdf        # overlapping text lines in the PDF
 *
 * <fixture> is qa/fixtures/report_model_<fixture>.json. The measure step
 * reports, per page, how far the body content stops above the page tail
 * (negative = overflow) and prints a PDF with the production options.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { reportModelSchema } from '@/lib/iq/model/schema';
import { backfillValueModules } from '@/lib/iq/engines/rent-ceiling';
import { ReportDocument } from '@/lib/iq/render/pages';
const fixture = process.argv[2] ?? '19thave_phase02';
const out = process.argv[3] ?? join(process.cwd(), 'qa', 'out', 'print-layout');
mkdirSync(out, { recursive: true });
const m = backfillValueModules(reportModelSchema.parse(JSON.parse(readFileSync(join(process.cwd(), 'qa/fixtures', `report_model_${fixture}.json`), 'utf8'))));
const nm = (p: string) => `file://${join(process.cwd(), 'node_modules', p)}`;
const css = ['@fontsource/inter/latin-400.css', '@fontsource/inter/latin-500.css', '@fontsource/inter/latin-600.css', '@fontsource/inter/latin-700.css', '@fontsource/inter/latin-800.css', '@fontsource/noto-sans-sc/chinese-simplified-400.css', '@fontsource/noto-sans-sc/chinese-simplified-500.css', '@fontsource/noto-sans-sc/chinese-simplified-600.css', '@fontsource/noto-sans-sc/chinese-simplified-700.css', '@fontsource/noto-serif-sc/chinese-simplified-600.css', '@fontsource/noto-serif-sc/chinese-simplified-700.css', '@fontsource/noto-serif-sc/chinese-simplified-900.css'].map((p) => `<link rel="stylesheet" href="${nm(p)}">`).join('\n');
for (const lang of ['zh', 'en', 'es'] as const) {
  const body = renderToStaticMarkup(createElement(ReportDocument, { model: m, lang }));
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">${css}<link rel="stylesheet" href="file://${join(process.cwd(), 'app/print/print.css')}"></head><body><div class="print-root" data-print-root="">${body}</div></body></html>`;
  writeFileSync(join(out, `${fixture}-${lang}.html`), html);
}
console.log('written', out);
