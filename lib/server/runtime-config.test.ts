/**
 * Runtime config precedence (审计整改 2026-12-04): a secret stored in iq_settings
 * must never shadow the deployment's own value; a setting may.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyRuntimeRows, RUNTIME_CONFIG_KEYS, RUNTIME_SECRET_KEYS, RUNTIME_SETTING_KEYS } from './runtime-config';

test('a secret row is ignored (and reported) when the deployment env already carries the key', () => {
  const env: Record<string, string | undefined> = { GOOGLE_MAPS_API_KEY: 'AIza-fresh-from-vercel' };
  const r = applyRuntimeRows([{ key: 'GOOGLE_MAPS_API_KEY', value: 'AIza-stale-in-table' }], env);
  assert.equal(env.GOOGLE_MAPS_API_KEY, 'AIza-fresh-from-vercel');
  assert.deepEqual(r.shadowed, ['GOOGLE_MAPS_API_KEY']);
  assert.deepEqual(r.applied, {});
});

test('a secret row fills a key the deployment does not carry (including an empty or quoted-empty value)', () => {
  const env: Record<string, string | undefined> = { YELP_API_KEY: '  ', CENSUS_API_KEY: '""' };
  const r = applyRuntimeRows(
    [
      { key: 'YELP_API_KEY', value: 'yelp-from-table' },
      { key: 'CENSUS_API_KEY', value: 'census-from-table' },
      { key: 'MAPBOX_TOKEN', value: 'pk.from-table' },
    ],
    env,
  );
  assert.equal(env.YELP_API_KEY, 'yelp-from-table');
  assert.equal(env.CENSUS_API_KEY, 'census-from-table');
  assert.equal(env.MAPBOX_TOKEN, 'pk.from-table');
  assert.deepEqual(r.shadowed, []);
  assert.deepEqual(Object.keys(r.applied).sort(), ['CENSUS_API_KEY', 'MAPBOX_TOKEN', 'YELP_API_KEY']);
});

test('a setting row overrides the deployment env, as before', () => {
  const env: Record<string, string | undefined> = { GOOGLE_PLACES_BILLED: '0', IQ_ENGINE: 'v1' };
  const r = applyRuntimeRows(
    [
      { key: 'GOOGLE_PLACES_BILLED', value: '1' },
      { key: 'IQ_ENGINE', value: 'v360' },
    ],
    env,
  );
  assert.equal(env.GOOGLE_PLACES_BILLED, '1');
  assert.equal(env.IQ_ENGINE, 'v360');
  assert.deepEqual(r.shadowed, []);
});

test('unknown keys and empty values are ignored; the allow-lists do not overlap', () => {
  const env: Record<string, string | undefined> = {};
  const r = applyRuntimeRows(
    [
      { key: 'OPENAI_API_KEY', value: 'never-from-the-table' },
      { key: 'GOOGLE_MAPS_API_KEY', value: '' },
      { key: null, value: 'x' },
    ],
    env,
  );
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.GOOGLE_MAPS_API_KEY, undefined);
  assert.deepEqual(r.ignored, ['OPENAI_API_KEY', 'GOOGLE_MAPS_API_KEY']);
  const overlap = RUNTIME_SETTING_KEYS.filter((k) => (RUNTIME_SECRET_KEYS as readonly string[]).includes(k));
  assert.deepEqual(overlap, []);
  assert.equal(RUNTIME_CONFIG_KEYS.length, RUNTIME_SETTING_KEYS.length + RUNTIME_SECRET_KEYS.length);
});
