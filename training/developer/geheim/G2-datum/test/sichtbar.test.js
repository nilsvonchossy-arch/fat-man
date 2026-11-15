'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { datumsBereich } = require('../src/datum.js');

test('gemeldeter Fehler', () => {
  assert.deepEqual(datumsBereich('2026-03-01', '2026-03-03'), ['2026-03-01', '2026-03-02', '2026-03-03']);
});
