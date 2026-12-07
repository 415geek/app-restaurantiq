/**
 * Refresh lib/iq/params/muni_stops.json — the SF Muni stop table D9 uses for
 * light-rail and bus access (audit roadmap Phase 02).
 *
 * Source: DataSF (City and County of San Francisco, ODC-PDDL):
 *   - Muni Stops          https://data.sf.gov/resource/i28k-bkz6.json  (points, Trapeze export)
 *   - Muni Simple Routes  https://data.sf.gov/resource/9exe-acju.json  (full-length route patterns, lines)
 * The SFMTA GTFS zip (gtfs.sfmta.com) carries the same stop ↔ route relation
 * directly; it was unreachable when this was written, so the relation is
 * derived geometrically here and the method is stated in the file.
 *
 * A stop is served by a route when (a) the stop lies within SNAP_M of the
 * route's line and (b) at least one other stop on the SAME street, 80–600 m
 * away, also lies within SNAP_M of that line — i.e. the route runs along the
 * stop's street rather than merely crossing it at the corner.
 *
 *   npx tsx scripts/refresh-muni-stops.ts            # writes lib/iq/params/muni_stops.json
 *   NODE_USE_ENV_PROXY=1 npx tsx scripts/refresh-muni-stops.ts   # behind an HTTPS proxy
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const STOPS_URL = 'https://data.sf.gov/resource/i28k-bkz6.json?$limit=10000&$select=stopid,stopname,latitude,longitude,onstreet,atstreet,data_as_of';
const ROUTES_URL = 'https://data.sf.gov/resource/9exe-acju.json?$limit=1000';
const OUT = join(process.cwd(), 'lib', 'iq', 'params', 'muni_stops.json');
const SNAP_M = 25;
const ALONG_MIN_M = 80;
const ALONG_MAX_M = 600;

export type MuniRouteKind = 'light_rail' | 'streetcar' | 'cable_car' | 'rapid' | 'express' | 'local';

interface RawStop { stopid: string; stopname: string; latitude: string; longitude: string; onstreet?: string; atstreet?: string; data_as_of?: string }
interface RawRoute { route_name: string; pattern_type?: string; direction?: string; shape: { type: string; coordinates: number[][][] | number[][] } }

export function classifyMuniRoute(name: string): MuniRouteKind | null {
  const n = name.trim().toUpperCase();
  if (/BUS$/.test(n)) return null; // rail-substitution shuttles (KBUS, LBUS …) are not a permanent service
  if (/^[JKLMNT]$/.test(n)) return 'light_rail';
  if (n === 'F' || n === 'E') return 'streetcar';
  if (n === 'C' || n === 'PH' || n === 'PM') return 'cable_car';
  if (/R$/.test(n)) return 'rapid';
  if (/(AX|BX|X)$/.test(n)) return 'express';
  return 'local';
}

/** Local equirectangular metres around a reference latitude — accurate to < 0.1 % over a city. */
function projector(refLat: number) {
  const kx = 111_320 * Math.cos((refLat * Math.PI) / 180);
  const ky = 110_540;
  return (lng: number, lat: number): [number, number] => [lng * kx, lat * ky];
}

function pointSegmentDistance(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx - p[0];
  const y = a[1] + t * dy - p[1];
  return Math.hypot(x, y);
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function main() {
  const [stopsRaw, routesRaw] = await Promise.all([getJson<RawStop[]>(STOPS_URL), getJson<RawRoute[]>(ROUTES_URL)]);
  const stops = stopsRaw
    .map((s) => ({ id: s.stopid, name: s.stopname, lat: Number(s.latitude), lng: Number(s.longitude), onstreet: (s.onstreet ?? '').trim().toUpperCase(), data_as_of: s.data_as_of ?? null }))
    .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  const refLat = stops.reduce((a, s) => a + s.lat, 0) / stops.length;
  const proj = projector(refLat);

  // Route name → every segment of every pattern (both directions, all patterns).
  const segmentsByRoute = new Map<string, Array<[[number, number], [number, number]]>>();
  const kinds = new Map<string, MuniRouteKind>();
  for (const r of routesRaw) {
    const kind = classifyMuniRoute(r.route_name);
    if (!kind) continue;
    kinds.set(r.route_name, kind);
    const lines: number[][][] = r.shape.type === 'MultiLineString' ? (r.shape.coordinates as number[][][]) : [r.shape.coordinates as number[][]];
    const segs = segmentsByRoute.get(r.route_name) ?? [];
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        segs.push([proj(line[i - 1][0], line[i - 1][1]), proj(line[i][0], line[i][1])]);
      }
    }
    segmentsByRoute.set(r.route_name, segs);
  }

  // Bounding boxes per route segment list, to skip far-away routes quickly.
  const bbox = new Map<string, [number, number, number, number]>();
  for (const [name, segs] of segmentsByRoute) {
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (const [a, b] of segs) {
      minx = Math.min(minx, a[0], b[0]); maxx = Math.max(maxx, a[0], b[0]);
      miny = Math.min(miny, a[1], b[1]); maxy = Math.max(maxy, a[1], b[1]);
    }
    bbox.set(name, [minx - SNAP_M, miny - SNAP_M, maxx + SNAP_M, maxy + SNAP_M]);
  }

  const projected = stops.map((s) => ({ ...s, xy: proj(s.lng, s.lat) }));
  const near = new Map<string, Set<string>>(); // stop id → routes whose line passes within SNAP_M
  for (const s of projected) {
    const set = new Set<string>();
    for (const [name, segs] of segmentsByRoute) {
      const [minx, miny, maxx, maxy] = bbox.get(name)!;
      if (s.xy[0] < minx || s.xy[0] > maxx || s.xy[1] < miny || s.xy[1] > maxy) continue;
      for (const [a, b] of segs) {
        if (pointSegmentDistance(s.xy, a, b) <= SNAP_M) {
          set.add(name);
          break;
        }
      }
    }
    near.set(s.id, set);
  }

  // (b) the route runs ALONG the stop's street: another stop on the same street, 80–600 m away, is also on the line.
  const byStreet = new Map<string, typeof projected>();
  for (const s of projected) {
    if (!s.onstreet) continue;
    const arr = byStreet.get(s.onstreet) ?? [];
    arr.push(s);
    byStreet.set(s.onstreet, arr);
  }
  const served = new Map<string, string[]>();
  let dropped = 0;
  for (const s of projected) {
    const candidates = near.get(s.id)!;
    const peers = byStreet.get(s.onstreet) ?? [];
    const keep: string[] = [];
    for (const route of candidates) {
      const along = peers.some((p) => {
        if (p.id === s.id) return false;
        const d = Math.hypot(p.xy[0] - s.xy[0], p.xy[1] - s.xy[1]);
        return d >= ALONG_MIN_M && d <= ALONG_MAX_M && near.get(p.id)!.has(route);
      });
      if (along) keep.push(route);
      else dropped++;
    }
    if (keep.length) served.set(s.id, keep.sort(routeSort));
  }

  const dataAsOf = stops.map((s) => s.data_as_of).filter((d): d is string => Boolean(d)).sort().at(-1) ?? null;
  const out = {
    source: 'DataSF · Muni Stops (i28k-bkz6) + Muni Simple Routes (9exe-acju), SFMTA Trapeze export',
    license: 'ODC Public Domain Dedication and License (PDDL) — City and County of San Francisco',
    method: `stop ↔ route: stop within ${SNAP_M} m of the route line and a second stop on the same street ${ALONG_MIN_M}–${ALONG_MAX_M} m away also on the line`,
    coverage: 'San Francisco (SFMTA Muni) only',
    data_as_of: dataAsOf,
    generated_at: new Date().toISOString().slice(0, 10),
    routes: [...kinds.entries()].sort((a, b) => routeSort(a[0], b[0])).map(([name, kind]) => ({ name, kind })),
    stops: projected
      .filter((s) => served.has(s.id))
      .map((s) => ({ id: s.id, name: s.name.replace(/\s+(NE|NW|SE|SW|N|S|E|W)?-?(NS|FS|MB|IS|PS|BZ|BB|FL|SI|SB|AB|TR)?(\/\S+)?$/, '').trim(), lat: Math.round(s.lat * 1e6) / 1e6, lng: Math.round(s.lng * 1e6) / 1e6, routes: served.get(s.id)! }))
      .sort((a, b) => Number(a.id) - Number(b.id)),
  };
  writeFileSync(OUT, JSON.stringify(out, null, 0) + '\n');
  const kindCount = new Map<string, number>();
  for (const s of out.stops) for (const r of s.routes) kindCount.set(kinds.get(r)!, (kindCount.get(kinds.get(r)!) ?? 0) + 1);
  console.log(`stops ${stops.length} → served ${out.stops.length} (dropped ${dropped} crossing-only pairs) · routes ${out.routes.length} · data_as_of ${dataAsOf}`);
  console.log('stop-route pairs by kind:', Object.fromEntries(kindCount));
  console.log(`written ${OUT}`);
}

function routeSort(a: string, b: string): number {
  const na = parseInt(a, 10);
  const nb = parseInt(b, 10);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  if (Number.isFinite(na) !== Number.isFinite(nb)) return Number.isFinite(na) ? 1 : -1;
  return a.localeCompare(b);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
