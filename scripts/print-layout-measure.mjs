/** Print-layout harness, step 2 — see scripts/print-layout-render.ts. Requires the local Chromium at /opt/pw-browsers/chromium (or set CHROMIUM_PATH). */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const fixture = process.argv[2] ?? '19thave_phase02';
const langs = (process.argv[3] ?? 'zh,en,es').split(',');
const out = process.argv[4] ?? `${process.cwd()}/qa/out/print-layout`;
mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: 900, height: 1200, deviceScaleFactor: 1 });
await p.emulateMediaType('print');
for (const lang of langs) {
  const url = `file://${out}/${fixture}-${lang}.html`;
  await p.goto(url, { waitUntil: 'networkidle0', timeout: 180000 });
  await new Promise((r) => setTimeout(r, 1500));
  const rows = await p.evaluate(() => {
    const pages = [...document.querySelectorAll('section.page')];
    return pages.map((pg) => {
      const r = pg.getBoundingClientRect();
      const body = pg.querySelector('.page-body');
      const tail = pg.querySelector('.page-tail');
      const foot = pg.querySelector('.page-foot');
      if (!body || !tail || !foot) return { page: pg.dataset.page ?? 'cover', id: pg.getAttribute('data-page-id') ?? 'cover', clearance: 999, tailClearance: 999, culprit: '' };
      const tailTop = tail.getBoundingClientRect().top;
      const footTop = foot.getBoundingClientRect().top;
      let maxBottom = body.getBoundingClientRect().top;
      let culprit = '';
      for (const el of body.querySelectorAll('*')) {
        const svg = el.closest('svg');
        if (svg && svg !== el) continue;
        const er = el.getBoundingClientRect();
        if (er.height === 0) continue;
        if (er.bottom > maxBottom) { maxBottom = er.bottom; culprit = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`; }
      }
      const tailBottom = tail.getBoundingClientRect().bottom;
      return { page: pg.dataset.page, id: pg.getAttribute('data-page-id') ?? '', pageHeight: Math.round(r.height), contentBottom: Math.round(maxBottom - r.top), tailTop: Math.round(tailTop - r.top), footTop: Math.round(footTop - r.top), clearance: Math.round(tailTop - maxBottom), tailClearance: Math.round(footTop - tailBottom), culprit };
    });
  });
  console.log(`== ${lang}`);
  for (const r of rows) console.log(`${String(r.page).padEnd(3)} ${String(r.id).padEnd(11)} content=${r.contentBottom} tail=${r.tailTop} foot=${r.footTop} clearance=${r.clearance} tailClear=${r.tailClearance} ${r.clearance < 0 || r.tailClearance < 0 ? 'OVERFLOW' : ''} (${r.culprit})`);
  await p.pdf({ path: `${out}/${fixture}-${lang}.pdf`, format: 'Letter', printBackground: true, preferCSSPageSize: true });
  const sections = await p.$$('section.page');
  for (let i = 0; i < sections.length; i++) {
    const r = rows[i];
    if (r.clearance < 0 || r.tailClearance < 0 || process.argv.includes('--all')) await sections[i].screenshot({ path: `${out}/${lang}-${String(i).padStart(2, '0')}.png` });
  }
}
await b.close();
