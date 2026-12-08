/**
 * D14 · DataSF registered businesses (审计 Phase 02 §2.1). The fixture is the
 * live response for 2406 19th Ave, San Francisco on 2026-12-07.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCostLedger, createMemoryCache } from './context';
import { addressKey, buildSfBusinessUrl, fetchSfBusinessRegistry, houseKey, summarizeSiteIdentity, SF_COUNTY_FIPS } from './sf-business-registry';
import type { FetchContext } from './types';

const fixture = readFileSync(join(process.cwd(), 'qa', 'fixtures', 'datasf_business_2406_19th_ave.json'), 'utf8');
const rows = JSON.parse(fixture) as Array<Record<string, unknown>>;
const NOW = new Date('2026-12-07T00:00:00Z');

function makeCtx(mode: 'ok' | 'http500' = 'ok') {
  const calls: string[] = [];
  const ctx: FetchContext = {
    fetch: (async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      calls.push(url);
      if (!url.startsWith('https://data.sf.gov/resource/g8m3-pdis.json')) throw new Error(`unexpected fetch ${url}`);
      if (mode === 'http500') return new Response('boom', { status: 500 });
      return new Response(fixture, { status: 200, headers: { 'content-type': 'application/json' } });
    }) as unknown as typeof fetch,
    cost: createCostLedger(),
    cache: createMemoryCache(),
    env: () => null,
    now: () => NOW,
    log: () => {},
    budgetMs: 40_000,
  };
  return { ctx, calls };
}

test('D14 address key: the street line of the matched address, upper-cased, as the dataset stores it', () => {
  assert.equal(addressKey('2406 19TH AVE, SAN FRANCISCO, CA, 94116', 'whatever'), '2406 19TH AVE');
  assert.equal(addressKey(null, '2406 19th  Ave, San Francisco, CA 94116'), '2406 19TH AVE');
  const url = decodeURIComponent(buildSfBusinessUrl("2406 O'FARRELL ST", 37.7, -122.4)).replace(/\+/g, ' ');
  assert.ok(url.includes("upper(full_business_address) like '2406 O''FARRELL ST%'"), `single quotes are doubled for SoQL: ${url}`);
  assert.ok(url.includes('within_circle(location,37.7,-122.4,25)'));
});

test('D14 summary — 2406 19th Ave: S & E Cafe since 2012, a 1,000–2,000 sq ft restaurant licence, and a new restaurant registration 37 days before the report', () => {
  const si = summarizeSiteIdentity(rows, '2406 19TH AVE', NOW);
  assert.equal(si.records, 5);
  assert.deepEqual(
    si.tenancies.map((t) => t.dba),
    ['Li Choi And Fong Inc', 'S And E Cafe', 'S & E Cafe', 'S & E Cafe', 'Kan Woo Shun LLC'],
    'chronological, oldest first',
  );
  assert.deepEqual(si.prior_restaurants, [{ dba: 'S And E Cafe', start: '2012-10-01', end: '2013-09-23' }]);
  assert.ok(si.current.includes('S & E Cafe'));
  assert.equal(si.floor_area_band, '1,000 - 2,000 SQFT');
  assert.deepEqual(si.latest_registration, { dba: 'Kan Woo Shun LLC', owner: 'Kan Woo Shun LLC', start: '2026-10-31', restaurant: true });
  assert.equal(si.latest_registration_days, 37);
  assert.equal(si.turnover_10y, 2, 'S & E Cafe (2024 owner) and Kan Woo Shun LLC started inside ten years');
  const kan = si.tenancies.at(-1)!;
  assert.equal(kan.naics, '722511');
  assert.equal(kan.active, true);
});

test('D14 fetch: outside San Francisco → not applicable with no network call; in SF → one query, parsed, then served from cache', async () => {
  const { ctx, calls } = makeCtx();
  const outside = await fetchSfBusinessRegistry({ address: '1711 El Camino Real, Millbrae, CA 94030', matchedAddress: null, lat: 37.6, lng: -122.39, countyFips: '06081' }, ctx);
  assert.equal(outside.status, 'failed');
  assert.equal(outside.data, null);
  assert.match(outside.coverage_note, /仅覆盖旧金山/);
  assert.equal(calls.length, 0);

  const sf = await fetchSfBusinessRegistry({ address: '2406 19th Ave, San Francisco, CA 94116', matchedAddress: '2406 19TH AVE, SAN FRANCISCO, CA, 94116', lat: 37.742859, lng: -122.475294, countyFips: SF_COUNTY_FIPS }, ctx);
  assert.equal(sf.id, 'D14');
  assert.equal(sf.status, 'ok');
  assert.equal(sf.cache, 'miss');
  assert.equal(calls.length, 1);
  assert.ok(decodeURIComponent(calls[0]).replace(/\+/g, ' ').includes("like '2406 19TH AVE%'"), calls[0]);
  assert.equal(sf.data?.records, 5);
  assert.match(sf.coverage_note, /DataSF 商户登记 5 条/);
  assert.match(sf.coverage_note, /最近一次登记 2026-10-31（Kan Woo Shun LLC，餐饮类），距今 37 天/);
  assert.match(sf.coverage_note, /执照记载餐厅面积档 1,000 - 2,000 SQFT/);
  assert.equal(sf.cost_usd, 0);

  const again = await fetchSfBusinessRegistry({ address: '2406 19th Ave, San Francisco, CA 94116', matchedAddress: '2406 19TH AVE, SAN FRANCISCO, CA, 94116', lat: 37.742859, lng: -122.475294, countyFips: SF_COUNTY_FIPS }, ctx);
  assert.equal(again.cache, 'hit');
  assert.equal(calls.length, 1);
});

test('D14 fetch: an HTTP failure is reported as failed with the reason, never thrown', async () => {
  const { ctx } = makeCtx('http500');
  const r = await fetchSfBusinessRegistry({ address: '2406 19th Ave, San Francisco, CA 94116', matchedAddress: null, lat: 37.742859, lng: -122.475294, countyFips: SF_COUNTY_FIPS }, ctx);
  assert.equal(r.status, 'failed');
  assert.match(r.coverage_note, /商户登记查询失败/);
  assert.match(r.error ?? '', /HTTP 500/);
});

test('D14 summary keeps the site\'s own house only: neighbours sharing the geocoded point (2404 / 2408 / 2409 19th Ave) are dropped, spelling variants of 2406 kept', () => {
  const neighbours = [
    { ttxid: 'n1', dba_name: 'Yee Ying Benevolent Association', full_business_address: '2404 19th Ave', location_start_date: '2024-01-01T00:00:00.000' },
    { ttxid: 'n2', dba_name: 'Finest City Registration SF', full_business_address: '2409 19th Ave Ste A6', location_start_date: '2025-03-03T00:00:00.000' },
    { ttxid: 'n3', dba_name: 'Five Animals Kung Fu Academy', full_business_address: '2408 19th Ave', location_start_date: '2013-10-01T00:00:00.000' },
    { ttxid: 'n4', dba_name: 'Citibank, N.A.', full_business_address: '2400 19th Ave Tarav334', location_start_date: '2002-06-03T00:00:00.000' },
    { ttxid: 'v1', dba_name: 'Variant Spelling Cafe', full_business_address: '2406 19 Th Ave', location_start_date: '2001-01-01T00:00:00.000', location_end_date: '2002-01-01T00:00:00.000' },
  ];
  const si = summarizeSiteIdentity([...rows, ...neighbours], '2406 19TH AVE', NOW);
  assert.equal(si.records, 6);
  assert.ok(!si.current.some((n) => /Yee Ying|Finest City|Five Animals|Citibank/.test(n)));
  assert.equal(si.tenancies[0].dba, 'Variant Spelling Cafe');
  assert.equal(houseKey('2409 19th Avenue Ste A2'), '2409|19TH');
  assert.equal(houseKey('2406 19 Th Ave'), '2406|19TH');
  assert.equal(houseKey('900 GRANT AVE'), '900|GRANT');
  assert.equal(houseKey(''), null);
});
