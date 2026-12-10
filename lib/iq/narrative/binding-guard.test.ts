import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindingViolations } from './binding-guard';

const m = {
  competitors: {
    walk10_l1_l2_count: 21,
    pool_radius_mi: 5,
    counts: { total: 447, direct: 29, same_category: 418, l3: 19, anchors: 5, primary_ring: 269, by_source: { google: 22, yelp: 25, foursquare: 0 } },
    l1: new Array(29).fill({}),
    l2_count: 418,
  },
  trade_area: {
    primary_ring: 'drive10',
    rings: [
      { id: 'walk10', radius_mi: 0.5 },
      { id: 'drive5', radius_mi: 1 },
      { id: 'drive10', radius_mi: 3 },
      { id: 'drive15', radius_mi: 5 },
    ],
  },
} as unknown as Parameters<typeof bindingViolations>[1];

test('binding guard: the audited sentences fail, the template sentences pass (zh)', () => {
  assert.equal(bindingViolations('0.5英里内已有29家同菜系餐厅，最近一家距离0.5英里。', m, 'zh').length, 1, '29 is the 5-mile pool, not the walk ring');
  assert.equal(bindingViolations('步行10分钟范围内同菜系与其他中餐共447家，竞争激烈。', m, 'zh').length, 1, '447 is the 5-mile total');
  assert.equal(bindingViolations('直线 0.5 英里半径范围内中餐 21 家，集聚分 25。', m, 'zh').length, 0);
  assert.equal(bindingViolations('5 英里内同菜系竞品 29 家、其他中餐 418 家。', m, 'zh').length, 0);
  assert.equal(bindingViolations('直线 3 英里内中餐 269 家。', m, 'zh').length, 0, 'the primary-ring count is held');
  assert.equal(bindingViolations('1 英里范围内还有多家粤菜馆。', m, 'zh').length, 0, 'no number, nothing to check');
});

test('binding guard: English and Spanish phrasings, both orders', () => {
  assert.equal(bindingViolations('There are 29 same-cuisine restaurants within 0.5 miles.', m, 'en').length, 1);
  assert.equal(bindingViolations('Within a 10-minute walk there are 447 Chinese restaurants.', m, 'en').length, 1);
  assert.equal(bindingViolations('21 Chinese restaurants within a 10-minute walk; 29 direct competitors within 5 miles.', m, 'en').length, 0);
  assert.equal(bindingViolations('Hay 29 restaurantes de la misma cocina a 0.5 millas.', m, 'es').length, 1);
  assert.equal(bindingViolations('A 10 minutos a pie hay 21 restaurantes chinos.', m, 'es').length, 0);
});
