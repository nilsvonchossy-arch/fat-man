'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LruCache } = require('../src/cache.js');

test('has aendert die Reihenfolge nicht', () => {
  const c = new LruCache({ max: 2 });
  c.set('a', 1).set('b', 2);
  assert.equal(c.has('a'), true);
  c.set('c', 3);
  assert.equal(c.has('a'), false);
  assert.equal(c.has('b'), true);
});
test('get verlaengert die Ablaufzeit nicht', () => {
  let t = 0;
  const c = new LruCache({ max: 3, ttlMs: 100, uhr: () => t });
  c.set('a', 1);
  t = 60; assert.equal(c.get('a'), 1);
  t = 100; assert.equal(c.get('a'), undefined);
});
test('set auf bestehenden Schluessel startet Ablaufzeit neu und macht ihn neuesten', () => {
  let t = 0;
  const c = new LruCache({ max: 2, ttlMs: 100, uhr: () => t });
  c.set('a', 1).set('b', 2);
  t = 50; c.set('a', 11);
  t = 120;
  assert.equal(c.get('a'), 11);
  assert.equal(c.has('b'), false);
  const d = new LruCache({ max: 2 });
  d.set('a', 1).set('b', 2).set('a', 3).set('c', 4);
  assert.equal(d.has('b'), false);
  assert.equal(d.get('a'), 3);
});
test('groesse zaehlt nur gueltige Eintraege', () => {
  let t = 0;
  const c = new LruCache({ max: 5, ttlMs: 10, uhr: () => t });
  c.set('a', 1); t = 5; c.set('b', 2);
  assert.equal(c.groesse, 2);
  t = 10; assert.equal(c.groesse, 1);
  t = 15; assert.equal(c.groesse, 0);
});
test('abgelaufene werden vor dem LRU-Eintrag verdraengt', () => {
  let t = 0;
  const c = new LruCache({ max: 3, ttlMs: 100, uhr: () => t });
  c.set('alt', 0);
  t = 50; c.set('x', 1); c.set('y', 2);
  t = 60; c.get('alt');
  t = 100; c.set('z', 3); // alt ist abgelaufen (gesetzt bei 0), x ist der LRU-Gueltige
  assert.equal(c.has('x'), true);
  assert.equal(c.has('y'), true);
  assert.equal(c.has('z'), true);
  assert.equal(c.groesse, 3);
});
test('set bestehender Schluessel verdraengt nichts', () => {
  const c = new LruCache({ max: 2 });
  c.set('a', 1).set('b', 2).set('b', 3);
  assert.equal(c.has('a'), true);
  assert.equal(c.groesse, 2);
});
test('delete', () => {
  let t = 0;
  const c = new LruCache({ max: 2, ttlMs: 10, uhr: () => t });
  c.set('a', 1).set('b', 2);
  assert.equal(c.delete('a'), true);
  assert.equal(c.delete('a'), false);
  t = 10;
  assert.equal(c.delete('b'), false);
});
test('Map-Semantik fuer Schluessel', () => {
  const c = new LruCache({ max: 10 });
  const o = {};
  c.set(NaN, 'nan').set(o, 'obj').set(1, 'zahl').set('1', 'text');
  assert.equal(c.get(NaN), 'nan');
  assert.equal(c.get(o), 'obj');
  assert.equal(c.get({}), undefined);
  assert.equal(c.get(1), 'zahl');
  assert.equal(c.get('1'), 'text');
});
test('undefined als Wert', () => {
  const c = new LruCache({ max: 2 });
  c.set('u', undefined);
  assert.equal(c.has('u'), true);
  assert.equal(c.groesse, 1);
});
test('ungueltige Optionen', () => {
  for (const o of [{}, { max: 0 }, { max: 1.5 }, { max: '2' }, { max: 2, ttlMs: 0 }, { max: 2, ttlMs: -5 }, { max: 2, ttlMs: Infinity }, { max: 2, ttlMs: NaN }]) {
    assert.throws(() => new LruCache(o), RangeError, JSON.stringify(o));
  }
});
test('Zeit nur ueber uhr', () => {
  let aufrufe = 0;
  const c = new LruCache({ max: 2, ttlMs: 1000, uhr: () => { aufrufe++; return 5; } });
  c.set('a', 1);
  c.get('a');
  assert.ok(aufrufe >= 1);
  const original = Date.now;
  Date.now = () => { throw new Error('Date.now benutzt'); };
  try {
    c.set('b', 2); c.get('b'); c.has('a'); void c.groesse; c.delete('a');
  } finally { Date.now = original; }
});
