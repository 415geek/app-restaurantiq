import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASSIFY_PAGE, classifyPoi, classifyPoiRow, type ClassifyPoiRow, type ClassifyPoiWrite } from './classify-poi';

const row = (id: string, name: string, cat: string, path: string[] = ['eat_and_drink', 'restaurant', cat], zh: string | null = null): ClassifyPoiRow => ({
  id,
  metro: 'sf-bay',
  name,
  names_json: { primary: name, common: zh ? { zh } : null },
  lat: 37.74,
  lng: -122.47,
  taxonomy_path: path,
  primary_category: cat,
  operating_status: 'open',
  brand: null,
});

test('classify_poi: category mapping, name keywords, Chinese fallback, and "none" for rows the rules cannot place', () => {
  const cantonese = classifyPoiRow(row('a', 'Hong Kong Lounge', 'cantonese_restaurant'));
  assert.equal(cantonese.sub_cuisine_method, 'rule');
  assert.ok(cantonese.sub_cuisine, 'a mapped category yields a sub-cuisine');
  assert.equal(cantonese.sub_cuisine_confidence, 0.9);

  const keyword = classifyPoiRow(row('b', 'S & E Cafe 港式茶餐厅', 'chinese_restaurant', ['eat_and_drink', 'restaurant', 'chinese_restaurant']));
  assert.ok(keyword.sub_cuisine, 'a Chinese name keyword yields a sub-cuisine');
  assert.ok(['rule', 'keyword'].includes(keyword.sub_cuisine_method));

  const generic = classifyPoiRow(row('c', 'Dragon Beaux', 'chinese_restaurant'));
  assert.equal(generic.sub_cuisine, 'other_chinese', 'a Chinese category without a finer keyword falls back to other_chinese');

  const grocer = classifyPoiRow(row('d', 'Safeway', 'grocery_store', ['shopping', 'food_and_beverage_store', 'grocery_store']));
  assert.equal(grocer.sub_cuisine, null);
  assert.equal(grocer.sub_cuisine_method, 'none');
  assert.equal(grocer.sub_cuisine_confidence, null);
});

test('classify_poi: pages until the table is exhausted, writes in batches of 500, marks every examined row, resumes under budget', async () => {
  const table = new Map<string, ClassifyPoiRow & { sub_cuisine_method?: string }>();
  // Every third row is a Chinese restaurant; the rest are grocers, which no rule places (a Mexican restaurant WOULD be placed: the taxonomy carries non-Chinese concepts too).
  for (let i = 0; i < 2_300; i++) {
    const id = `p${String(i).padStart(5, '0')}`;
    table.set(id, i % 3 === 0 ? row(id, 'Golden Wok', 'chinese_restaurant') : row(id, 'Safeway', 'grocery_store', ['shopping', 'food_and_beverage_store', 'grocery_store']));
  }
  const writes: ClassifyPoiWrite[][] = [];
  const deps = {
    page: async (_metro: string, limit: number) => [...table.values()].filter((r) => !r.sub_cuisine_method).sort((a, b) => a.id.localeCompare(b.id)).slice(0, limit),
    write: async (rows: ClassifyPoiWrite[]) => {
      writes.push(rows);
      for (const w of rows) table.get(w.id)!.sub_cuisine_method = w.sub_cuisine_method;
    },
  };
  const r = await classifyPoi({ metro: 'sf-bay', budgetMs: 60_000 }, deps);
  assert.equal(r.ok, true);
  assert.equal(r.scanned, 2_300);
  assert.equal(r.classified, 767, 'every third row is a Chinese restaurant');
  assert.equal(r.by_method.none, 1_533);
  assert.equal(r.truncated, false);
  assert.deepEqual(writes.map((w) => w.length), [500, 500, 500, 500, 300]);
  assert.ok([...table.values()].every((x) => x.sub_cuisine_method), 'no row is left unexamined');
  const again = await classifyPoi({ metro: 'sf-bay' }, deps);
  assert.equal(again.scanned, 0, 'a second run finds nothing left to examine');

  // Budget exhausted → truncated, resumable.
  let clock = 0;
  const slow = { ...deps, now: () => (clock += 30_000), page: async (m: string, limit: number) => deps.page(m, Math.min(limit, CLASSIFY_PAGE)) };
  for (const v of table.values()) delete v.sub_cuisine_method;
  const t = await classifyPoi({ metro: 'sf-bay', budgetMs: 40_000 }, slow);
  assert.equal(t.truncated, true);
  assert.ok(t.scanned < 2_300);
});
