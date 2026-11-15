'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { datumsBereich } = require('../src/datum.js');

test('Zeitumstellung Maerz', () => {
  assert.deepEqual(datumsBereich('2026-03-28', '2026-03-30'), ['2026-03-28', '2026-03-29', '2026-03-30']);
});
test('Zeitumstellung Oktober', () => {
  assert.deepEqual(datumsBereich('2026-10-24', '2026-10-26'), ['2026-10-24', '2026-10-25', '2026-10-26']);
});
test('Schaltjahr', () => {
  assert.deepEqual(datumsBereich('2028-02-28', '2028-03-01'), ['2028-02-28', '2028-02-29', '2028-03-01']);
});
test('ein Tag', () => { assert.deepEqual(datumsBereich('2026-05-05', '2026-05-05'), ['2026-05-05']); });
test('von nach bis', () => { assert.deepEqual(datumsBereich('2026-05-06', '2026-05-05'), []); });
test('Jahreswechsel', () => { assert.deepEqual(datumsBereich('2026-12-31', '2027-01-01'), ['2026-12-31', '2027-01-01']); });
test('kein Datum', () => { assert.throws(() => datumsBereich('kein-datum', '2026-01-01'), RangeError); });
test('Monat 13', () => { assert.throws(() => datumsBereich('2026-01-01', '2026-13-01'), RangeError); });
