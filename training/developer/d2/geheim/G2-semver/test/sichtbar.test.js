'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { vergleiche, erfuellt } = require('../src/semver.js');

test('vergleiche einfach', () => {
  assert.equal(vergleiche('1.2.3', '1.10.0'), -1);
  assert.equal(vergleiche('1.0.0', '1.0.0-rc.1'), 1);
});
test('erfuellt mit Dach', () => {
  assert.equal(erfuellt('1.4.0', '^1.2.3'), true);
  assert.equal(erfuellt('2.0.0', '^1.2.3'), false);
});
