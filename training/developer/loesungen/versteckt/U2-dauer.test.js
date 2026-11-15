'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDauer } = require('../src/dauer.js');

test('nur Stunden', () => { assert.equal(parseDauer('2h'), 120); });
test('Komma', () => { assert.equal(parseDauer('1,5h'), 90); });
test('Punkt', () => { assert.equal(parseDauer('1.5h'), 90); });
test('gross und ohne Leerzeichen', () => { assert.equal(parseDauer(' 2H15M '), 135); });
test('null Minuten', () => { assert.equal(parseDauer('0m'), 0); });
test('Rundung', () => { assert.equal(parseDauer('0.01h'), 1); });
test('Unsinn', () => { assert.throws(() => parseDauer('abc'), TypeError); });
test('leer', () => { assert.throws(() => parseDauer(''), TypeError); });
test('falsche Reihenfolge', () => { assert.throws(() => parseDauer('30m 1h'), TypeError); });
test('doppelt', () => { assert.throws(() => parseDauer('1h1h'), TypeError); });
test('kein String', () => { assert.throws(() => parseDauer(90), TypeError); });
