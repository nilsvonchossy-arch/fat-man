'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { kuerzeText } = require('../src/kuerzen.js');

test('genau passend bleibt', () => { assert.equal(kuerzeText('Hallo schöne Welt', 17), 'Hallo schöne Welt'); });
test('Leerzeichen genau an der Grenze', () => { assert.equal(kuerzeText('Hallo schöne Welt', 13), 'Hallo schöne…'); });
test('eine Stelle zu knapp', () => { assert.equal(kuerzeText('Hallo schöne Welt', 12), 'Hallo…'); });
test('langes erstes Wort hart', () => { assert.equal(kuerzeText('Donaudampfschifffahrt', 10), 'Donaudamp…'); });
test('max 1', () => { assert.equal(kuerzeText('Hallo', 1), '…'); });
test('Leerzeichen vor Auslassung entfernt', () => { assert.equal(kuerzeText('a  b  c d', 6), 'a  b…'); });
test('nie laenger als max', () => {
  const t = 'Ein ziemlich langer Satz mit vielen kleinen Woertern darin';
  for (let m = 1; m <= t.length + 2; m++) assert.ok(kuerzeText(t, m).length <= m, 'max ' + m);
});
test('max 0', () => { assert.throws(() => kuerzeText('Hallo', 0), RangeError); });
test('max keine ganze Zahl', () => { assert.throws(() => kuerzeText('Hallo', 2.5), RangeError); });
test('kein String', () => { assert.throws(() => kuerzeText(42, 5), TypeError); });
