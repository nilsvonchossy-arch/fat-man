'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDauer } = require('../src/dauer.js');

test('Stunden und Minuten', () => { assert.equal(parseDauer('1h 30m'), 90); });
test('nur Minuten', () => { assert.equal(parseDauer('45m'), 45); });
