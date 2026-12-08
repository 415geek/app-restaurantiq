/**
 * D14 · Site identity & business history — DataSF "Registered Business
 * Locations" (Office of the Treasurer & Tax Collector, ODC-PDDL).
 *
 * Audit Phase 02 §2.1: a paid site report that never says what is at the
 * address today, who was there before, and whether the space has just been
 * re-let is not a site report. Every business that pays SF registration tax
 * appears here with its DBA, owner, location start / end dates, the licence
 * descriptions it holds (which include the restaurant floor-area band) and,
 * since July 2026, the self-reported NAICS code.
 *
 * Coverage is San Francisco only. Anywhere else the source reports itself as
 * not applicable rather than "no history"; a blank is never a finding.
 */
import { roundCoord } from '@/lib/funnel/iq-market-cache';
import { fetchWithTimeout } from './context';
import { DATA_SOURCE_NAMES, failed, nowIso, type DataResult, type FetchContext } from './types';

export const SF_BUSINESS_SOURCE_ID = 'D14' as const;
export const SF_BUSINESS_URL = 'https://data.sf.gov/resource/g8m3-pdis.json';
export const SF_BUSINESS_LICENSE = 'ODC Public Domain Dedication and License (PDDL) — City and County of San Francisco (DataSF)';
const SOURCE_LABEL = 'DataSF Registered Business Locations (g8m3-pdis)';
const CACHE_SOURCE = 'iq360_sf_business';
const CACHE_TTL_S = 30 * 24 * 3600;
/** County FIPS of the City and County of San Francisco — the dataset's whole coverage. */
export const SF_COUNTY_FIPS = '06075';
/** Records whose registered point lies within this many metres of the site also count (address spellings differ). */
const POINT_RADIUS_M = 25;
const MAX_ROWS = 200;
/** A registration newer than this at the address is a lease-availability signal (risk register). */
export const RECENT_REGISTRATION_DAYS = 365;

export interface Tenancy {
  dba: string;
  owner: string | null;
  /** ISO date (YYYY-MM-DD) or null. */
  start: string | null;
  end: string | null;
  active: boolean;
  naics: string | null;
  license: string | null;
  /** true / false when the record says so (NAICS 722 or licence text), null when it cannot be told. */
  restaurant: boolean | null;
}

export interface SiteIdentity {
  source: 'datasf';
  address_key: string;
  records: number;
  /** Chronological, oldest first. */
  tenancies: Tenancy[];
  /** DBA names of tenancies without an end date. */
  current: string[];
  latest_registration: { dba: string; owner: string | null; start: string; restaurant: boolean | null } | null;
  /** Age of the latest registration at fetch time, days. */
  latest_registration_days: number | null;
  /** Restaurant tenancies that have ended, oldest first. */
  prior_restaurants: Array<{ dba: string; start: string | null; end: string | null }>;
  /** e.g. "1,000 - 2,000 SQFT" when a restaurant licence names the band. */
  floor_area_band: string | null;
  /** Distinct DBA registrations that started in the last ten years. */
  turnover_10y: number;
  data_as_of: string | null;
}

export interface SfBusinessInput {
  address: string;
  matchedAddress: string | null;
  lat: number;
  lng: number;
  countyFips: string | null;
}

interface RawRow {
  ttxid?: string;
  dba_name?: string;
  ownership_name?: string;
  full_business_address?: string;
  dba_start_date?: string;
  dba_end_date?: string;
  location_start_date?: string;
  location_end_date?: string;
  administratively_closed?: string;
  self_reported_naics_code?: string;
  naic_code?: string;
  lic_code_description?: string;
  lic_code_descriptions_list?: string;
  data_as_of?: string;
}

const RESTAURANT_WORDS = /\b(restaurant|cafe|café|caf[eé]teria|bakery|kitchen|noodle|dim ?sum|bbq|grill|bistro|diner|pizza|sushi|taqueria|deli|boba|tea ?house|eatery|food|wok|pho|ramen|dumpling)\b/i;

/** "2406 19TH AVE, SAN FRANCISCO, CA, 94116" → "2406 19TH AVE" (the dataset's `full_business_address` is the street line only). */
export function addressKey(matched: string | null, given: string): string {
  const src = (matched ?? given).split(',')[0] ?? '';
  return src.replace(/\s+/g, ' ').trim().toUpperCase();
}

export function buildSfBusinessUrl(key: string, lat: number, lng: number): string {
  const esc = key.replace(/'/g, "''");
  const where = `upper(full_business_address) like '${esc}%' OR within_circle(location,${lat},${lng},${POINT_RADIUS_M})`;
  const params = new URLSearchParams({ $where: where, $limit: String(MAX_ROWS), $order: 'location_start_date' });
  return `${SF_BUSINESS_URL}?${params}`;
}

const day = (s: string | undefined | null): string | null => (s ? s.slice(0, 10) : null);

/**
 * "2406 19th Ave" / "2406 19 Th Ave Ste A4" → "2406|19TH". The 25 m circle in
 * the query catches spelling variants of the same house, but also the
 * neighbours (2404, 2408, 2409 across the street share one geocoded point);
 * only rows with the same house number and street token are the site.
 */
export function houseKey(address: string | null | undefined): string | null {
  const m = /^\s*(\d+[A-Z]?)\s+(\d+)\s*(ST|ND|RD|TH)\b|^\s*(\d+[A-Z]?)\s+([A-Z0-9]+)/i.exec((address ?? '').toUpperCase().replace(/\s+/g, ' '));
  if (!m) return null;
  return m[1] ? `${m[1]}|${m[2]}${m[3]}` : `${m[4]}|${m[5]}`;
}

function restaurantFlag(naics: string | null, license: string | null, dba: string): boolean | null {
  if (naics && /^722/.test(naics)) return true;
  if (naics && !/^722/.test(naics) && naics.length >= 3) return false;
  if (license && /RESTAURANT|FOOD|CAF|BAKERY/i.test(license)) return true;
  if (RESTAURANT_WORDS.test(dba)) return true;
  return null;
}

/** Pure: rows → site identity. Exported for tests and the fixture-backed regression case. */
export function summarizeSiteIdentity(rows: RawRow[], key: string, now: Date): SiteIdentity {
  const seen = new Set<string>();
  const tenancies: Tenancy[] = [];
  let band: string | null = null;
  let dataAsOf: string | null = null;
  const site = houseKey(key);
  for (const r of rows) {
    // The circle match brings the neighbours along; keep the site's own house only.
    if (site && houseKey(r.full_business_address) !== site) continue;
    const id = r.ttxid ?? `${r.dba_name}|${r.location_start_date}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const dba = (r.dba_name ?? '').trim();
    if (!dba) continue;
    const license = (r.lic_code_descriptions_list ?? r.lic_code_description ?? '').trim() || null;
    const naics = (r.self_reported_naics_code ?? r.naic_code ?? '').trim() || null;
    const start = day(r.location_start_date) ?? day(r.dba_start_date);
    const end = day(r.location_end_date) ?? day(r.dba_end_date);
    const closedAdmin = (r.administratively_closed ?? '').trim() !== '';
    const m = license ? /RESTAURANT\s+([\d,]+\s*-\s*[\d,]+\s*SQFT|OVER\s+[\d,]+\s*SQFT|UNDER\s+[\d,]+\s*SQFT)/i.exec(license) : null;
    if (m && !band) band = m[1].replace(/\s+/g, ' ').trim();
    if (r.data_as_of && (!dataAsOf || r.data_as_of > dataAsOf)) dataAsOf = r.data_as_of.slice(0, 10);
    tenancies.push({ dba, owner: (r.ownership_name ?? '').trim() || null, start, end, active: end == null && !closedAdmin, naics, license, restaurant: restaurantFlag(naics, license, dba) });
  }
  tenancies.sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''));
  const current = [...new Set(tenancies.filter((t) => t.active).map((t) => t.dba))];
  const latest = [...tenancies].filter((t) => t.start).sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''))[0] ?? null;
  const latestDays = latest?.start ? Math.max(0, Math.round((now.getTime() - new Date(`${latest.start}T00:00:00Z`).getTime()) / 86_400_000)) : null;
  const tenYearsAgo = new Date(now.getTime() - 10 * 365.25 * 86_400_000).toISOString().slice(0, 10);
  const turnover = new Set(tenancies.filter((t) => t.start && t.start >= tenYearsAgo).map((t) => t.dba.toLowerCase().replace(/[^a-z0-9]/g, ''))).size;
  return {
    source: 'datasf',
    address_key: key,
    records: tenancies.length,
    tenancies,
    current,
    latest_registration: latest?.start ? { dba: latest.dba, owner: latest.owner, start: latest.start, restaurant: latest.restaurant } : null,
    latest_registration_days: latestDays,
    prior_restaurants: tenancies.filter((t) => t.restaurant === true && !t.active).map((t) => ({ dba: t.dba, start: t.start, end: t.end })),
    floor_area_band: band,
    turnover_10y: turnover,
    data_as_of: dataAsOf,
  };
}

export async function fetchSfBusinessRegistry(input: SfBusinessInput, ctx: FetchContext): Promise<DataResult<SiteIdentity>> {
  const started = Date.now();
  if (input.countyFips !== SF_COUNTY_FIPS) {
    return failed<SiteIdentity>(SF_BUSINESS_SOURCE_ID, ctx, {
      source: SOURCE_LABEL,
      license: SF_BUSINESS_LICENSE,
      note: '商户登记与前任租户数据源目前仅覆盖旧金山市（DataSF）；本址不在覆盖范围，未检查',
    });
  }
  const key = addressKey(input.matchedAddress, input.address);
  if (!/^\d+\s+\S/.test(key)) {
    return failed<SiteIdentity>(SF_BUSINESS_SOURCE_ID, ctx, { source: SOURCE_LABEL, license: SF_BUSINESS_LICENSE, note: `地址无门牌号，无法在商户登记中查找（${key || '—'}）` });
  }
  const cacheKey = `${key}|${roundCoord(input.lat)},${roundCoord(input.lng)}`;
  let rows: RawRow[] | null = null;
  let cache: DataResult<SiteIdentity>['cache'] = 'none';
  try {
    rows = await ctx.cache.get<RawRow[]>(CACHE_SOURCE, cacheKey);
    if (rows) cache = 'hit';
  } catch (e) {
    ctx.log('[sf-business] cache read failed', e);
  }
  if (!rows) {
    try {
      const res = await fetchWithTimeout(ctx, buildSfBusinessUrl(key, input.lat, input.lng), { method: 'GET', headers: { Accept: 'application/json' }, timeoutMs: 10_000 });
      if (!res.ok) throw new Error(`datasf HTTP ${res.status}`);
      const raw = (await res.json()) as unknown;
      if (!Array.isArray(raw)) throw new Error('datasf: unexpected payload');
      rows = raw as RawRow[];
      cache = 'miss';
      try {
        await ctx.cache.set(CACHE_SOURCE, cacheKey, rows, CACHE_TTL_S);
      } catch (e) {
        ctx.log('[sf-business] cache write failed', e);
      }
    } catch (e) {
      const msg = e instanceof Error ? (e.name === 'AbortError' ? 'timeout' : e.message) : String(e);
      return failed<SiteIdentity>(SF_BUSINESS_SOURCE_ID, ctx, { source: SOURCE_LABEL, license: SF_BUSINESS_LICENSE, note: `商户登记查询失败（${msg.slice(0, 80)}）`, error: msg });
    }
  }
  const identity = summarizeSiteIdentity(rows, key, ctx.now());
  const notes: string[] = [];
  if (identity.records === 0) notes.push(`DataSF 商户登记中未找到「${key}」的记录（可能是新地址、地址写法不同，或该铺位从未登记过营业）`);
  else {
    notes.push(`DataSF 商户登记 ${identity.records} 条：${identity.tenancies.map((t) => `${t.dba}（${t.start?.slice(0, 7) ?? '?'}→${t.active ? '在册' : (t.end?.slice(0, 7) ?? '?')}）`).join('、')}`);
    if (identity.latest_registration && identity.latest_registration_days != null && identity.latest_registration_days <= RECENT_REGISTRATION_DAYS) {
      notes.push(`最近一次登记 ${identity.latest_registration.start}（${identity.latest_registration.dba}${identity.latest_registration.restaurant ? '，餐饮类' : ''}），距今 ${identity.latest_registration_days} 天`);
    }
    if (identity.floor_area_band) notes.push(`执照记载餐厅面积档 ${identity.floor_area_band}`);
  }
  return {
    id: SF_BUSINESS_SOURCE_ID,
    name: DATA_SOURCE_NAMES.D14,
    status: identity.records === 0 ? 'partial' : 'ok',
    data: identity,
    source: SOURCE_LABEL,
    fetched_at: nowIso(ctx),
    license: SF_BUSINESS_LICENSE,
    cost_usd: 0,
    coverage_note: notes.join('；'),
    cache,
    elapsed_ms: Date.now() - started,
  };
}
