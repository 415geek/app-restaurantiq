import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importPoiRows, POI_IMPORT_MAX_ROWS, type PoiUpsertClient } from './poi-import';

function fakeClient(failAt: number | null = null) {
  const batches: Record<string, unknown>[][] = [];
  const client: PoiUpsertClient = {
    async upsert(rows) {
      if (failAt != null && batches.length === failAt) return { error: { message: 'boom' } };
      batches.push(rows);
      return { error: null };
    },
  };
  return { client, batches };
}

const good = (i: number) => ({
  id: `gers-${i}`,
  metro: 'sf-bay',
  name: `Place ${i}`,
  names_json: { primary: `Place ${i}`, common: null },
  lat: 37.74 + i / 10_000,
  lng: -122.47,
  taxonomy_path: ['eat_and_drink', 'restaurant', 'chinese_restaurant'],
  primary_category: 'chinese_restaurant',
  operating_status: 'open',
  confidence: 0.9,
  brand: null,
  address: `${i} Taraval St`,
  sources_json: [{ dataset: 'meta' }],
  release: '2026-11-18.0',
  last_seen: '2026-12-10',
  // Columns the loader must never overwrite are dropped even when sent.
  sub_cuisine: 'cantonese',
  first_seen: '2020-01-01',
});

test('poi_import: validates rows, drops classifier / first_seen columns, upserts in batches of 500, counts per metro', async () => {
  const { client, batches } = fakeClient();
  const rows = Array.from({ length: 1_201 }, (_, i) => good(i));
  rows.push({ ...good(9_999), lat: 'x' } as unknown as ReturnType<typeof good>);
  rows.push({ ...good(9_998), id: '' });
  const r = await importPoiRows({ rows }, client);
  assert.equal(r.ok, true);
  assert.equal(r.received, 1_203);
  assert.equal(r.upserted, 1_201);
  assert.equal(r.rejected, 2);
  assert.equal(r.rejected_samples.length, 2);
  assert.deepEqual(r.metros, { 'sf-bay': 1_201 });
  assert.deepEqual(batches.map((b) => b.length), [500, 500, 201]);
  const first = batches[0][0];
  assert.ok(!('sub_cuisine' in first) && !('first_seen' in first), 'classifier output and first_seen are never sent');
  assert.equal(first.operating_status, 'open');
  assert.equal(first.last_seen, '2026-12-10');
});

test('poi_import: a bad body or an upsert failure is reported, never thrown', async () => {
  const { client } = fakeClient();
  const empty = await importPoiRows({ rows: [] }, client);
  assert.equal(empty.ok, false);
  assert.match(empty.error ?? '', /body/);
  const tooMany = await importPoiRows({ rows: Array.from({ length: POI_IMPORT_MAX_ROWS + 1 }, (_, i) => good(i)) }, client);
  assert.equal(tooMany.ok, false);
  const failing = fakeClient(1);
  const r = await importPoiRows({ rows: Array.from({ length: 700 }, (_, i) => good(i)) }, failing.client);
  assert.equal(r.ok, false);
  assert.equal(r.upserted, 500);
  assert.match(r.error ?? '', /upsert failed at row 500: boom/);
});
