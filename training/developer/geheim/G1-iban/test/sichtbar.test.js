'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { istGueltigeIban } = require('../src/iban.js');

test('gueltige deutsche IBAN', () => { assert.equal(istGueltigeIban('DE89 3704 0044 0532 0130 00'), true); });
test('falsche Pruefsumme', () => { assert.equal(istGueltigeIban('DE89 3704 0044 0532 0130 01'), false); });
