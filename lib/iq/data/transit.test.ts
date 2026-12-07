import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCostLedger, createMemoryCache } from './context';
import { buildCaltransQueryUrl, describeLocalTransitZh, fetchTransit, loadMuniTable, loadStationTable, rankMuniRoutes, rankStations } from './transit';
import type { FetchContext } from './types';

const caltransFixture = readFileSync(join(process.cwd(), 'qa', 'fixtures', 'caltrans_aadt_millbrae.json'), 'utf8');

function makeCtx(mode: 'ok' | 'throw' | 'http500' = 'ok') {
  const calls: string[] = [];
  const ctx: FetchContext = {
    fetch: (async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      calls.push(url);
      if (!url.startsWith('https://caltrans-gis.dot.ca.gov/')) throw new Error(`unexpected fetch ${url}`);
      if (mode === 'throw') throw new Error('socket hang up');
      if (mode === 'http500') return new Response('boom', { status: 500 });
      return new Response(caltransFixture, { status: 200, headers: { 'content-type': 'application/json' } });
    }) as unknown as typeof fetch,
    cost: createCostLedger(),
    cache: createMemoryCache(),
    env: () => null,
    now: () => new Date('2026-09-12T00:00:00Z'),
    log: () => {},
    budgetMs: 40_000,
  };
  return { ctx, calls };
}

const millbrae = { lat: 37.6005, lng: -122.387, stateAbbr: 'CA' };

test('D9 station table loads: 50 BART + 30 Caltrain, BART ridership marked approximate', () => {
  const t = loadStationTable();
  assert.equal(t.stations.filter((s) => s.system === 'BART').length, 50);
  assert.equal(t.stations.filter((s) => s.system === 'Caltrain').length, 30);
  assert.ok(t.stations.filter((s) => s.system === 'BART').every((s) => s.avg_weekday_exits != null));
  assert.ok(t.stations.filter((s) => s.system === 'Caltrain').every((s) => s.avg_weekday_exits == null));
  assert.match(t.ridership_source ?? '', /FY2024/);
});

test('D9 transit: Millbrae → walkable BART + Caltrain, nearest 3, AADT top 5 by volume', async () => {
  const { ctx, calls } = makeCtx();
  const r = await fetchTransit(millbrae, ctx);
  assert.equal(r.id, 'D9');
  assert.ok(r.data);
  assert.equal(r.data.walk_radius_m, 800);

  const rail = r.data.rail_stations;
  assert.equal(rail.length, 3, 'two walkable + nearest fill to 3');
  assert.equal(rail[0].name, 'Millbrae');
  assert.ok(rail[0].distance_m < 100);
  const walkable = rail.filter((s) => s.walkable);
  assert.deepEqual(walkable.map((s) => s.system).sort(), ['BART', 'Caltrain']);
  const bart = rail.find((s) => s.system === 'BART' && s.name === 'Millbrae');
  assert.equal(bart?.avg_weekday_exits, 2600);
  assert.match(bart?.ridership_source ?? '', /BART FY2024/);
  const caltrain = rail.find((s) => s.system === 'Caltrain');
  assert.equal(caltrain?.avg_weekday_exits, null);
  assert.equal(caltrain?.ridership_source, null);
  assert.ok(!rail[2].walkable && rail[2].distance_m > 800, 'third is the non-walkable nearest fill');
  for (let i = 1; i < rail.length; i++) assert.ok(rail[i].distance_m >= rail[i - 1].distance_m);

  assert.equal(r.data.aadt_source, 'caltrans');
  assert.equal(r.data.aadt.length, 5);
  assert.deepEqual(
    r.data.aadt.map((a) => a.aadt),
    [231000, 218000, 126000, 98000, 34500],
  );
  assert.equal(r.data.aadt[0].route_name, 'US-101');
  assert.equal(r.data.aadt[0].year, 2022);
  assert.ok(r.data.aadt.every((a) => a.distance_m > 0 && a.distance_m < 2 * 1609.344 + 500));
  const ecr = r.data.aadt.find((a) => a.route === '82');
  assert.ok(ecr && ecr.distance_m < 200, 'El Camino Real segment is right at the site');

  assert.equal(r.status, 'partial', 'Caltrain ridership null → partial');
  assert.match(r.coverage_note, /步行 800 m 内 2 站/);
  assert.match(r.coverage_note, /Caltrans AADT 2 mi 内 5 段/);
  assert.equal(calls.length, 1);
  assert.equal(r.cache, 'miss');

  const r2 = await fetchTransit(millbrae, ctx);
  assert.equal(r2.cache, 'hit');
  assert.equal(calls.length, 1, 'AADT served from cache');
});

test('D9 transit: all-BART walkable set → ok when every station has ridership', async () => {
  const { ctx } = makeCtx();
  const r = await fetchTransit(millbrae, ctx, {
    stations: () => ({
      ridership_source: 'test',
      stations: [
        { system: 'BART', name: 'A', lat: 37.6005, lng: -122.387, avg_weekday_exits: 100 },
        { system: 'BART', name: 'B', lat: 37.62, lng: -122.39, avg_weekday_exits: 200 },
      ],
    }),
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.data?.rail_stations.length, 2);
});

test('D9 transit: non-CA → aadt [] with note, no Caltrans call', async () => {
  const { ctx, calls } = makeCtx();
  const r = await fetchTransit({ lat: 40.7128, lng: -74.006, stateAbbr: 'NY' }, ctx);
  assert.equal(r.status, 'partial');
  assert.deepEqual(r.data?.aadt, []);
  assert.equal(r.data?.aadt_source, 'none');
  assert.deepEqual(r.data?.rail_stations, [], 'Bay Area station table is not applied 4,000 km away');
  assert.match(r.coverage_note, /非加州：AADT 未获取/);
  assert.match(r.coverage_note, /仅覆盖湾区/);
  assert.equal(calls.length, 0);
});

test('D9 transit: Caltrans failure → partial with rail intact, never throws', async () => {
  const { ctx } = makeCtx('throw');
  const r = await fetchTransit(millbrae, ctx);
  assert.equal(r.status, 'partial');
  assert.equal(r.data?.rail_stations.length, 3);
  assert.deepEqual(r.data?.aadt, []);
  assert.equal(r.data?.aadt_source, 'none');
  assert.match(r.error ?? '', /caltrans: socket hang up/);

  const { ctx: ctx500 } = makeCtx('http500');
  const r500 = await fetchTransit(millbrae, ctx500);
  assert.equal(r500.status, 'partial');
  assert.match(r500.error ?? '', /HTTP 500/);
});

test('D9 transit: station table failure everywhere → failed', async () => {
  const { ctx } = makeCtx('throw');
  const r = await fetchTransit(millbrae, ctx, {
    stations: () => {
      throw new Error('bad json');
    },
  });
  assert.equal(r.status, 'failed');
  assert.equal(r.data, null);
  assert.match(r.error ?? '', /stations: bad json/);
});

test('D9 helpers: rankStations respects custom walk radius; Caltrans URL mirrors legacy query', () => {
  const table = loadStationTable();
  const wide = rankStations(millbrae, table, 3000);
  assert.ok(wide.filter((s) => s.walkable).length >= 4, 'SFO + Broadway join within 3 km');
  const url = new URL(buildCaltransQueryUrl(37.6, -122.39));
  assert.equal(url.searchParams.get('geometryType'), 'esriGeometryPoint');
  assert.equal(url.searchParams.get('units'), 'esriSRUnit_Meter');
  assert.equal(url.searchParams.get('distance'), String(2 * 1609.344));
  assert.equal(url.searchParams.get('f'), 'json');
});

// ───────────── 审计 Phase 02 §2.3: SF Muni light rail and bus ─────────────

const nineteenthAve = { lat: 37.742859, lng: -122.475294 };

test('D9 Muni table loads: J/K/L/M/N/T light rail, R = rapid, X = express, F streetcar, cable cars; shuttles excluded; every stop has a route', () => {
  const t = loadMuniTable();
  const kinds = new Map(t.routes.map((r) => [r.name, r.kind] as const));
  for (const n of ['J', 'K', 'L', 'M', 'N', 'T']) assert.equal(kinds.get(n), 'light_rail', n);
  assert.equal(kinds.get('28R'), 'rapid');
  assert.equal(kinds.get('28'), 'local');
  assert.equal(kinds.get('1X'), 'express');
  assert.equal(kinds.get('F'), 'streetcar');
  assert.equal(kinds.get('PH'), 'cable_car');
  assert.ok(!kinds.has('KBUS') && !kinds.has('LBUS'), 'rail-substitution shuttles are not permanent service');
  assert.ok(t.stops.length > 2_500, `stops ${t.stops.length}`);
  assert.ok(t.stops.every((s) => s.routes.length > 0 && Number.isFinite(s.lat) && Number.isFinite(s.lng)));
  assert.ok(t.stops.filter((s) => s.routes.includes('L')).length > 100, 'the L Taraval has well over 100 stops in both directions');
  assert.match(t.license, /PDDL/);
  assert.match(t.data_as_of ?? '', /^\d{4}-\d{2}-\d{2}/);
});

test('D9 Muni: 2406 19th Ave → L Taraval light rail at the corner and the 28 / 28R on 19th Ave; Millbrae → outside coverage, never "no bus"', () => {
  const lt = rankMuniRoutes(nineteenthAve, loadMuniTable(), 800);
  assert.equal(lt.coverage, 'covered');
  assert.equal(lt.agency, 'SFMTA Muni');
  const L = lt.routes.find((r) => r.name === 'L');
  assert.ok(L, 'L Taraval found');
  assert.equal(L.kind, 'light_rail');
  assert.ok(L.distance_m < 100, `L stop ${L.distance_m} m`);
  assert.match(L.nearest_stop, /Taraval St&19th Ave/);
  assert.equal(lt.routes.find((r) => r.name === '28R')?.kind, 'rapid');
  assert.equal(lt.routes.find((r) => r.name === '28')?.kind, 'local');
  assert.equal(lt.routes[0].name, 'L', 'fixed-guideway routes come first');
  assert.ok(lt.stops_walkable >= 10);
  for (let i = 1; i < lt.routes.length; i++) assert.ok(lt.routes[i].distance_m <= 800);
  assert.match(describeLocalTransitZh(lt), /^Muni 步行 800 m 内 \d+ 条线路：轻轨 L（Taraval St&19th Ave \d+ m）/);
  assert.match(describeLocalTransitZh(lt), /；快线公交 28R（19th Ave&Taraval St \d+ m）；公交 28、/);

  const mil = rankMuniRoutes(millbrae, loadMuniTable(), 800);
  assert.equal(mil.coverage, 'outside');
  assert.equal(mil.routes.length, 0);
  assert.equal(mil.stops_walkable, 0);
  assert.match(describeLocalTransitZh(mil), /仅覆盖旧金山 Muni.*未检查/);
});

test('D9 fetchTransit carries local_transit: a Muni-covered site with no heavy rail is reported, not scored as transit-less', async () => {
  const { ctx } = makeCtx();
  const r = await fetchTransit({ ...nineteenthAve, stateAbbr: 'CA' }, ctx);
  assert.ok(r.data?.local_transit);
  assert.equal(r.data.local_transit.coverage, 'covered');
  assert.ok(r.data.local_transit.routes.some((x) => x.name === 'L' && x.kind === 'light_rail'));
  assert.ok(r.data.rail_stations.every((s) => !s.walkable), 'no BART / Caltrain within 800 m of 19th & Taraval');
  assert.match(r.coverage_note, /Muni 步行 800 m 内 \d+ 条线路/);
  assert.match(r.source, /muni_stops\.json/);
  assert.match(r.license, /DataSF Muni/);
});
