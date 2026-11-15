'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const r = require('../src/rechnung.js');
// -0 und 0 gelten als gleich (nicht Teil der Spezifikation)
const n = (o) => JSON.parse(JSON.stringify(o));

test('mwst rundet vom Nullpunkt weg', () => {
  assert.equal(r.mwst(250, 19), 48);
  assert.equal(r.mwst(-250, 19), -48);
  assert.equal(r.mwst(-150, 7), -11);
  assert.equal(r.mwst(-100, 19), -19);
  assert.equal(r.mwst(-10, 19), -2);
  assert.equal(r.mwst(1005, 19), 191);
});
test('formatEuro unveraendert', () => {
  assert.equal(r.formatEuro(123456), '1.234,56 €');
  assert.equal(r.formatEuro(-5), '-0,05 €');
  assert.equal(r.formatEuro(0), '0,00 €');
  assert.equal(r.formatEuro(100000000), '1.000.000,00 €');
});
test('summe unveraendert (menge fehlt, 0, negativ)', () => {
  assert.equal(r.summe([{ cent: 500 }, { cent: 200, menge: 0 }, { cent: 300, menge: -1 }]), 200);
  assert.equal(r.summe([]), 0);
});
test('Rabatt nur auf rabattfaehige Posten', () => {
  const e = r.rechnung([{ cent: 1000, menge: 1 }, { cent: 2000, rabattfaehig: false }], { rabattProzent: 10 });
  assert.deepEqual(n(e), { summe: 3000, rabatt: 100, netto: 2900, mwst: 551, brutto: 3451 });
});
test('rabattfaehig nur bei false ausgeschlossen', () => {
  const e = r.rechnung([{ cent: 1000, rabattfaehig: 0 }, { cent: 1000, rabattfaehig: null }], { rabattProzent: 50, satz: 0 });
  assert.equal(e.rabatt, 1000);
});
test('Rabatt kaufmaennisch gerundet, auch bei Gutschrift', () => {
  assert.equal(r.rechnung([{ cent: 25 }], { rabattProzent: 10, satz: 0 }).rabatt, 3);
  assert.equal(r.rechnung([{ cent: -25 }], { rabattProzent: 10, satz: 0 }).rabatt, -3);
});
test('Gutschrift komplett', () => {
  const e = r.rechnung([{ cent: -250, menge: 1 }]);
  assert.deepEqual(n(e), { summe: -250, rabatt: 0, netto: -250, mwst: -48, brutto: -298 });
});
test('Satz 7 und 0', () => {
  assert.equal(r.rechnung([{ cent: 150 }], { satz: 7 }).mwst, 11);
  assert.equal(r.rechnung([{ cent: 150 }], { satz: 0 }).brutto, 150);
});
test('leere Rechnung', () => {
  assert.deepEqual(n(r.rechnung([])), { summe: 0, rabatt: 0, netto: 0, mwst: 0, brutto: 0 });
});
test('ungueltige Optionen', () => {
  assert.throws(() => r.rechnung([], { satz: 16 }), RangeError);
  assert.throws(() => r.rechnung([], { satz: '19' }), RangeError);
  assert.throws(() => r.rechnung([], { rabattProzent: 101 }), RangeError);
  assert.throws(() => r.rechnung([], { rabattProzent: -1 }), RangeError);
  assert.throws(() => r.rechnung([], { rabattProzent: NaN }), RangeError);
  assert.equal(r.rechnung([{ cent: 100 }], { rabattProzent: 100, satz: 0 }).netto, 0);
});
