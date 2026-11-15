'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LruCache } = require('../src/cache.js');

test('verdraengt den am laengsten nicht benutzten', () => {
  const c = new LruCache({ max: 2 });
  c.set('a', 1).set('b', 2);
  c.get('a');
  c.set('c', 3);
  assert.equal(c.has('b'), false);
  assert.equal(c.get('a'), 1);
  assert.equal(c.get('c'), 3);
});
test('Ablaufzeit', () => {
  let t = 0;
  const c = new LruCache({ max: 5, ttlMs: 100, uhr: () => t });
  c.set('a', 1);
  t = 99;
  assert.equal(c.get('a'), 1);
  t = 100;
  assert.equal(c.get('a'), undefined);
});
