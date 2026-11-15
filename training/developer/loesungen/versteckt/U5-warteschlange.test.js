'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Warteschlange } = require('../src/warteschlange.js');

test('FIFO bei gleicher Prioritaet', () => {
  const w = new Warteschlange();
  for (let i = 0; i < 20; i++) w.push('x' + i, i % 2);
  const raus = [];
  while (w.groesse) raus.push(w.pop());
  const soll = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map((i) => 'x' + i);
  assert.deepEqual(raus, soll);
});
test('leer liefert undefined', () => { assert.equal(new Warteschlange().pop(), undefined); });
test('groesse', () => {
  const w = new Warteschlange();
  w.push('a', 2).push('b');
  assert.equal(w.groesse, 2);
  w.pop();
  assert.equal(w.groesse, 1);
});
test('blick entfernt nicht', () => {
  const w = new Warteschlange();
  w.push('a').push('b', 3);
  assert.equal(w.blick(), 'b');
  assert.equal(w.groesse, 2);
  assert.equal(w.pop(), 'b');
});
test('negative Prioritaet', () => {
  const w = new Warteschlange();
  w.push('neg', -1).push('null');
  assert.equal(w.pop(), 'null');
});
test('ungueltige Prioritaet', () => {
  const w = new Warteschlange();
  assert.throws(() => w.push('a', NaN), TypeError);
  assert.throws(() => w.push('a', '5'), TypeError);
  assert.throws(() => w.push('a', Infinity), TypeError);
});
test('Verkettung', () => { const w = new Warteschlange(); assert.equal(w.push('a', 1), w); });
