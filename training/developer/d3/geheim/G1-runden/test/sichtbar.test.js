'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { rundeEuro } = require('../src/runden.js');

test('abrunden', () => { assert.equal(rundeEuro(2.4), 2); });
test('aufrunden', () => { assert.equal(rundeEuro(2.6), 3); });
