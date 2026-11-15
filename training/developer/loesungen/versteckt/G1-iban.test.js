'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { istGueltigeIban } = require('../src/iban.js');

test('klein und ohne Leerzeichen', () => { assert.equal(istGueltigeIban('de89370400440532013000'), true); });
test('GB mit Buchstaben im Inneren', () => { assert.equal(istGueltigeIban('GB82 WEST 1234 5698 7654 32'), true); });
test('AT', () => { assert.equal(istGueltigeIban('AT61 1904 3002 3457 3201'), true); });
test('CH', () => { assert.equal(istGueltigeIban('CH93 0076 2011 6238 5295 7'), true); });
test('NL', () => { assert.equal(istGueltigeIban('NL91 ABNA 0417 1643 00'), true); });
test('falsche Laenge DE', () => { assert.equal(istGueltigeIban('DE89 3704 0044 0532 0130 0'), false); });
test('nicht unterstuetztes Land', () => { assert.equal(istGueltigeIban('FR14 2004 1010 0505 0001 3M02 606'), false); });
test('Bindestriche nicht erlaubt', () => { assert.equal(istGueltigeIban('DE89-3704-0044-0532-0130-00'), false); });
test('kein String', () => { assert.equal(istGueltigeIban(null), false); assert.equal(istGueltigeIban(12345), false); });
test('leer', () => { assert.equal(istGueltigeIban(''), false); });
