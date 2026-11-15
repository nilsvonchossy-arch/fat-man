'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv } = require('../src/csv.js');

test('doppelte Anfuehrungszeichen', () => {
  assert.deepEqual(parseCsv('"sie sagte ""hallo""",x'), [['sie sagte "hallo"', 'x']]);
});
test('Zeilenumbruch im Feld bleibt wie im Text', () => {
  assert.deepEqual(parseCsv('"a\r\nb",c\r\nd,e'), [['a\r\nb', 'c'], ['d', 'e']]);
  assert.deepEqual(parseCsv('"a\nb",c'), [['a\nb', 'c']]);
});
test('Anfuehrungszeichen mitten im Feld ist normal', () => {
  assert.deepEqual(parseCsv('ab"c,d'), [['ab"c', 'd']]);
});
test('CRLF und LF gemischt', () => {
  assert.deepEqual(parseCsv('a,b\r\nc,d\ne,f'), [['a', 'b'], ['c', 'd'], ['e', 'f']]);
});
test('BOM wird entfernt', () => {
  assert.deepEqual(parseCsv('﻿name,ort\nx,y'), [['name', 'ort'], ['x', 'y']]);
});
test('Leerzeichen bleiben', () => {
  assert.deepEqual(parseCsv(' a , b '), [[' a ', ' b ']]);
});
test('ein Zeilenumbruch am Ende erzeugt keine Zeile', () => {
  assert.deepEqual(parseCsv('a,b\n'), [['a', 'b']]);
  assert.deepEqual(parseCsv('a,b\r\n'), [['a', 'b']]);
});
test('leere Zeile in der Mitte und leere Felder', () => {
  assert.deepEqual(parseCsv('a\n\nb'), [['a'], [''], ['b']]);
  assert.deepEqual(parseCsv(',,'), [['', '', '']]);
  assert.deepEqual(parseCsv('a,""'), [['a', '']]);
});
test('leerer Text', () => {
  assert.deepEqual(parseCsv(''), []);
  assert.deepEqual(parseCsv('﻿'), []);
});
test('anderes Trennzeichen', () => {
  assert.deepEqual(parseCsv('a;"b;c"\nd;e', { trenner: ';' }), [['a', 'b;c'], ['d', 'e']]);
  assert.deepEqual(parseCsv('a\tb,c', { trenner: '\t' }), [['a', 'b,c']]);
});
test('ungueltiges Trennzeichen', () => {
  assert.throws(() => parseCsv('a', { trenner: ';;' }), TypeError);
  assert.throws(() => parseCsv('a', { trenner: '"' }), TypeError);
  assert.throws(() => parseCsv('a', { trenner: '\n' }), TypeError);
  assert.throws(() => parseCsv('a', { trenner: '' }), TypeError);
});
test('offenes Anfuehrungszeichen nennt die Startzeile', () => {
  assert.throws(() => parseCsv('a,b\nc,"d\ne\nf'), (e) => e instanceof SyntaxError && /Zeile 2\b/.test(e.message));
});
test('Zeichen nach schliessendem Anfuehrungszeichen', () => {
  assert.throws(() => parseCsv('a\n"b"x,c'), (e) => e instanceof SyntaxError && /Zeile 2\b/.test(e.message));
});
