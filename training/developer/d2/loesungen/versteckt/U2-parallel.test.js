'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { begrenzt } = require('../src/parallel.js');

const warte = (ms, wert) => new Promise((r) => setTimeout(() => r(wert), ms));

function beobachter() {
  const z = { jetzt: 0, max: 0, gestartet: [] };
  z.aufgabe = (id, ms, wert, fehler) => () => {
    z.gestartet.push(id); z.jetzt++; z.max = Math.max(z.max, z.jetzt);
    return new Promise((res, rej) => setTimeout(() => { z.jetzt--; fehler ? rej(fehler) : res(wert); }, ms));
  };
  return z;
}

test('nie mehr als limit gleichzeitig, aber limit ausgeschoepft', async () => {
  const z = beobachter();
  const a = [];
  for (let i = 0; i < 9; i++) a.push(z.aufgabe(i, 5 + (i % 3) * 7, i));
  const erg = await begrenzt(a, 3);
  assert.deepEqual(erg, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(z.max, 3);
});
test('Start in Array-Reihenfolge', async () => {
  const z = beobachter();
  await begrenzt([z.aufgabe('a', 20), z.aufgabe('b', 5), z.aufgabe('c', 5), z.aufgabe('d', 5)], 2);
  assert.deepEqual(z.gestartet, ['a', 'b', 'c', 'd']);
});
test('nach Fehler keine weitere Aufgabe, Fehler unveraendert', async () => {
  const z = beobachter();
  const boom = new Error('boom');
  const p = begrenzt([z.aufgabe('a', 30), z.aufgabe('b', 5, null, boom), z.aufgabe('c', 5), z.aufgabe('d', 5)], 2);
  await assert.rejects(p, (e) => e === boom);
  await warte(60);
  assert.deepEqual(z.gestartet, ['a', 'b']);
});
test('synchron werfende Aufgabe zaehlt als Fehler', async () => {
  const z = beobachter();
  const boom = new Error('sync');
  const p = begrenzt([z.aufgabe('a', 10), () => { throw boom; }, z.aufgabe('c', 5)], 2);
  await assert.rejects(p, (e) => e === boom);
  await warte(30);
  assert.deepEqual(z.gestartet, ['a']);
});
test('spaeterer Fehler laufender Aufgabe wird ignoriert', async () => {
  const erster = new Error('erster');
  const p = begrenzt([
    () => new Promise((_, rej) => setTimeout(() => rej(new Error('spaet')), 20)),
    () => new Promise((_, rej) => setTimeout(() => rej(erster), 5))
  ], 2);
  await assert.rejects(p, (e) => e === erster);
  await warte(40);
});
test('Werte ohne Promise', async () => {
  assert.deepEqual(await begrenzt([() => 1, () => warte(5, 2), () => 3], 1), [1, 2, 3]);
});
test('ungueltiges limit lehnt ab und startet nichts', async () => {
  for (const limit of [0, -1, 1.5, NaN, '2', undefined]) {
    let gestartet = false;
    await assert.rejects(begrenzt([() => { gestartet = true; }], limit), RangeError);
    assert.equal(gestartet, false);
  }
});
test('Infinity startet alle sofort', async () => {
  const z = beobachter();
  const a = [];
  for (let i = 0; i < 6; i++) a.push(z.aufgabe(i, 10, i));
  await begrenzt(a, Infinity);
  assert.equal(z.max, 6);
});
test('keine Funktion lehnt vor jedem Start ab', async () => {
  let gestartet = false;
  await assert.rejects(begrenzt([() => { gestartet = true; }, 42], 1), TypeError);
  assert.equal(gestartet, false);
});
test('liefert immer ein Promise und veraendert die Eingabe nicht', async () => {
  const a = [() => 1, () => 2];
  const kopie = a.slice();
  const p = begrenzt(a, 5);
  assert.ok(p instanceof Promise);
  await p;
  assert.deepEqual(a, kopie);
  const q = begrenzt([], 0);
  assert.ok(q instanceof Promise);
  await assert.rejects(q, RangeError);
});
