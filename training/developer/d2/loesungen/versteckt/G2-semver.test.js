'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { vergleiche, erfuellt } = require('../src/semver.js');

test('Prerelease-Reihenfolge aus der Spezifikation', () => {
  const reihe = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0'];
  for (let i = 0; i < reihe.length; i++) {
    for (let j = 0; j < reihe.length; j++) {
      assert.equal(vergleiche(reihe[i], reihe[j]), Math.sign(i - j), reihe[i] + ' vs ' + reihe[j]);
    }
  }
});
test('numerisch kleiner als alphanumerisch, ASCII-Vergleich', () => {
  assert.equal(vergleiche('1.0.0-1', '1.0.0-a'), -1);
  assert.equal(vergleiche('1.0.0-Z', '1.0.0-a'), -1);
  assert.equal(vergleiche('1.0.0-alpha-2', '1.0.0-alpha-10'), 1);
  assert.equal(vergleiche('1.0.0-0a', '1.0.0-1'), 1);
});
test('Build wird ignoriert', () => {
  assert.equal(vergleiche('1.0.0+build.1', '1.0.0+build.2'), 0);
  assert.equal(vergleiche('1.0.0-rc.1+007', '1.0.0-rc.1'), 0);
});
test('grosse Zahlen exakt', () => {
  assert.equal(vergleiche('9007199254740993.0.0', '9007199254740992.0.0'), 1);
  assert.equal(vergleiche('1.0.0-9007199254740993', '1.0.0-9007199254740992'), 1);
});
test('ungueltige Versionen', () => {
  for (const v of ['1.02.3', '01.2.3', '1.2', '1.2.3.4', 'v1.2.3', ' 1.2.3', '1.2.3-', '1.2.3-01', '1.2.3-a..b', '1.2.3+', '1.2.3-a+b+c', '1.2.3-ä']) {
    assert.throws(() => vergleiche(v, '1.0.0'), TypeError, v);
  }
  assert.throws(() => vergleiche(1, '1.0.0'), TypeError);
  assert.doesNotThrow(() => vergleiche('0.0.0', '1.0.0-0a+001'));
});
test('Tilde und Dach', () => {
  assert.equal(erfuellt('1.2.9', '~1.2.3'), true);
  assert.equal(erfuellt('1.3.0', '~1.2.3'), false);
  assert.equal(erfuellt('0.2.9', '^0.2.3'), true);
  assert.equal(erfuellt('0.3.0', '^0.2.3'), false);
  assert.equal(erfuellt('0.0.3', '^0.0.3'), true);
  assert.equal(erfuellt('0.0.4', '^0.0.3'), false);
  assert.equal(erfuellt('1.2.2', '^1.2.3'), false);
});
test('Operatoren, Mengen und Oder', () => {
  assert.equal(erfuellt('1.2.3', '1.2.3'), true);
  assert.equal(erfuellt('1.2.3', '=1.2.3'), true);
  assert.equal(erfuellt('1.2.3+abc', '1.2.3'), true);
  assert.equal(erfuellt('1.4.0', '>=1.2.0 <1.5.0'), true);
  assert.equal(erfuellt('1.5.0', '>=1.2.0 <1.5.0'), false);
  assert.equal(erfuellt('1.5.0', '>1.4.9 <=1.5.0'), true);
  assert.equal(erfuellt('3.1.0', '^1.0.0 || >=3.0.0'), true);
  assert.equal(erfuellt('2.1.0', '^1.0.0 || >=3.0.0'), false);
  assert.equal(erfuellt('1.0.0', '<1.0.0'), false);
});
test('Prerelease-Regel', () => {
  assert.equal(erfuellt('1.2.3-beta.2', '>=1.2.3-beta.1'), true);
  assert.equal(erfuellt('1.2.4-beta.1', '>=1.2.3-beta.1'), false);
  assert.equal(erfuellt('1.3.0-rc.1', '^1.2.0'), false);
  assert.equal(erfuellt('1.2.3-rc.1', '^1.2.3-beta.1'), true);
  assert.equal(erfuellt('1.2.3-alpha', '^1.2.3-beta.1'), false);
  assert.equal(erfuellt('2.0.0-rc.1', '<2.0.0'), false);
  assert.equal(erfuellt('1.0.0-rc.1', '>=0.9.0 || >=1.0.0-beta'), true);
  assert.equal(erfuellt('1.0.0-rc.1', '>=1.0.0-beta <1.0.0 || ^0.9.0'), true);
  assert.equal(erfuellt('1.0.0-rc.1', '^0.9.0 >=1.0.0-0 || >=0.9.0'), false);
});
test('Prerelease der unteren Grenze bleibt erhalten', () => {
  assert.equal(erfuellt('1.2.3', '~1.2.3-beta.1'), true);
  assert.equal(erfuellt('1.2.3-beta.0', '~1.2.3-beta.1'), false);
  assert.equal(erfuellt('1.2.3-beta.5', '~1.2.3-beta.1'), true);
});
test('ungueltige Bereiche', () => {
  for (const b of ['', '   ', '>>1.2.3', '1.2', '^v1.2.3', '!1.2.3', '1.2.3 ||', '|| 1.2.3']) {
    assert.throws(() => erfuellt('1.2.3', b), TypeError, JSON.stringify(b));
  }
  assert.throws(() => erfuellt('1.2', '^1.0.0'), TypeError);
});
