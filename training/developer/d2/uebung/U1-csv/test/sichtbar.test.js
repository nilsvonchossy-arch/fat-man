'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv } = require('../src/csv.js');

test('einfache Zeilen', () => {
  assert.deepEqual(parseCsv('a,b\nc,d'), [['a', 'b'], ['c', 'd']]);
});
test('Anfuehrungszeichen mit Trenner', () => {
  assert.deepEqual(parseCsv('"x,y",z'), [['x,y', 'z']]);
});
