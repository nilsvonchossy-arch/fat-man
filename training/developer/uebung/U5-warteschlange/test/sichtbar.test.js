'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Warteschlange } = require('../src/warteschlange.js');

test('hoechste Prioritaet zuerst', () => {
  const w = new Warteschlange();
  w.push('niedrig', 1).push('hoch', 5);
  assert.equal(w.pop(), 'hoch');
  assert.equal(w.pop(), 'niedrig');
});
test('ohne Prioritaet wie bisher', () => {
  const w = new Warteschlange();
  w.push('a').push('b');
  assert.equal(w.pop(), 'a');
});
