// Unit-Tests der Tray-Logik (AP9 T3). Aufruf: node --test tray/tests/
// Lädt den Block <script id="logik"> aus tray/index.html, damit die geprüfte Logik genau die veröffentlichte ist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');
const block = html.match(/<script id="logik">([\s\S]*?)<\/script>/);
assert.ok(block, 'Block <script id="logik"> fehlt');
const L = new Function(block[1] + '\nreturn FatManTray;')();

const kurz = (farbe, sitz = [], extra = {}) => ({ erreichbar: true, zeit: 'z', farbe, titel: 'T', text: 'S',
  wartet: sitz.filter(([, z]) => z === 'wartet').map(([p]) => p), steht: sitz.filter(([, z]) => z === 'steht').map(([p]) => p),
  sitzungen: sitz.map(([projekt, zustand]) => ({ projekt, zustand })), ...extra });
const alles = { ...L.VORGABE };

test('Zustand aus der Kurzlage', () => {
  assert.equal(L.zustand(null), 'aus');
  assert.equal(L.zustand({ erreichbar: false }), 'aus');
  assert.equal(L.zustand({ erreichbar: true, veraltet: true }), 'veraltet');
  assert.equal(L.zustand(kurz('gruen')), 'laeuft');
  assert.equal(L.zustand(kurz('gelb')), 'wartet');
  assert.equal(L.zustand(kurz('rot')), 'steht');
  assert.equal(L.zustand(kurz('leer')), 'leer');
  assert.equal(L.zustand(kurz('lila')), 'aus');
});

test('Antwort von curl.exe deuten', () => {
  assert.deepEqual(L.deuteAntwort(7, ''), { erreichbar: false });
  assert.deepEqual(L.deuteAntwort(0, 'kein json'), { erreichbar: false });
  assert.deepEqual(L.deuteAntwort(0, '{"fehler":"Unbekannt"}'), { erreichbar: true, veraltet: true });
  const d = L.deuteAntwort(0, JSON.stringify({ zeit: 'z', farbe: 'gelb', titel: 'Eine Sitzung wartet auf dich.', text: 'x', wartet: ['fm-probe'], steht: [], sitzungen: [{ projekt: 'fm-probe', zustand: 'wartet' }] }));
  assert.equal(d.erreichbar, true);
  assert.equal(L.zustand(d), 'wartet');
  assert.deepEqual(d.wartet, ['fm-probe']);
});

test('Hinweise: nichts beim ersten Abruf, nur bei Wechsel', () => {
  const w = kurz('gelb', [['fm-probe', 'wartet'], ['csv-tool', 'laeuft']]);
  assert.deepEqual(L.hinweise(null, w, alles, false), []);
  assert.deepEqual(L.hinweise(kurz('gruen', [['csv-tool', 'laeuft']]), w, alles, false), ['fm-probe wartet auf dich. Öffne den Leitstand, um zu antworten.']);
  assert.deepEqual(L.hinweise(w, w, alles, false), [], 'gleicher Zustand meldet sich nicht noch einmal');
  const zwei = kurz('gelb', [['a', 'wartet'], ['b', 'wartet'], ['c', 'wartet']]);
  assert.deepEqual(L.hinweise(kurz('leer'), zwei, alles, false), ['a, b und c warten auf dich. Öffne den Leitstand, um zu antworten.']);
});

test('Hinweise: steht und Leitstand aus', () => {
  const r = kurz('rot', [['csv-tool', 'steht']]);
  assert.deepEqual(L.hinweise(kurz('gruen', [['csv-tool', 'laeuft']]), r, alles, false), ['csv-tool steht: Keine Rolle ist mehr aktiv. Sieh im Leitstand nach.']);
  const weg = { erreichbar: false };
  assert.equal(L.hinweise(r, weg, alles, false).length, 1);
  assert.match(L.hinweise(r, weg, alles, false)[0], /nicht mehr erreichbar/);
  assert.deepEqual(L.hinweise(r, weg, alles, true), [], 'selbst beendet: kein Hinweis');
  assert.deepEqual(L.hinweise(weg, weg, alles, false), []);
});

test('Hinweise lassen sich je Art abschalten', () => {
  const vor = kurz('gruen', [['a', 'laeuft'], ['b', 'laeuft']]);
  const jetzt = kurz('rot', [['a', 'wartet'], ['b', 'steht']]);
  assert.equal(L.hinweise(vor, jetzt, alles, false).length, 2);
  assert.deepEqual(L.hinweise(vor, jetzt, { ...alles, hinweisWartet: false, hinweisSteht: false }, false), []);
  assert.deepEqual(L.hinweise(jetzt, { erreichbar: false }, { ...alles, hinweisAus: false }, false), []);
});

test('Tooltip höchstens 100 Zeichen, Texte für aus und veraltet', () => {
  assert.equal(L.tooltip({ erreichbar: false }), 'Der Leitstand läuft nicht.');
  assert.equal(L.tooltip({ erreichbar: true, veraltet: true }), 'Der Leitstand läuft in einer alten Fassung.');
  assert.ok(L.tooltip(kurz('gelb', [], { titel: 'x'.repeat(300) })).length <= 100);
  assert.match(L.satz({ erreichbar: true, veraltet: true }, false), /Fat Man Leitstand/);
});

test('Menü je Zustand', () => {
  const aus = L.menue({ erreichbar: false }, false);
  assert.ok(aus.some((e) => e.aktion === 'starten'));
  assert.ok(!aus.some((e) => e.aktion === 'beenden'));
  const w = L.menue(kurz('gelb', [['fm-probe', 'wartet'], ['csv-tool', 'laeuft']]), false);
  assert.equal(w[0].label, 'T'); assert.equal(w[0].enabled, false);
  assert.ok(w.some((e) => e.label === 'fm-probe: wartet auf dich' && e.href === 'http://localhost:4747/#fragen'));
  assert.ok(w.some((e) => e.label === 'csv-tool: läuft' && e.href === 'http://localhost:4747/#brett/csv-tool'));
  assert.ok(w.some((e) => e.label === 'Auftragsbrett') && w.some((e) => e.label === 'Kontingente'));
  assert.ok(w.every((e) => !String(e.label || '').includes('·')), 'keine Punkt-Ketten (hallmark)');
  assert.ok(w.some((e) => e.label === 'Leitstand öffnen'));
  assert.ok(!w.some((e) => e.aktion === 'beenden'), 'extern gestartet: Tray beendet nicht');
  assert.ok(L.menue(kurz('gruen', [['a', 'laeuft']]), true).some((e) => e.aktion === 'beenden'));
  assert.ok(w.every((e) => !e.aktion || ['starten', 'beenden', 'fenster'].includes(e.aktion)));
  assert.ok(w.every((e) => !/antwort|freigeb/i.test(e.label || '')), 'nie Fragen beantworten oder freigeben');
});

test('Ordner: nur harmlose Laufwerkspfade', () => {
  for (const ok of ['C:\\dev\\fat-man', 'D:\\Projekte\\Fat Man', 'C:\\dev\\fat-man\\']) assert.ok(L.ordnerErlaubt(ok), ok);
  for (const nein of ['', 'dev\\fat-man', '\\\\server\\freigabe', 'C:\\dev\\..\\Windows', 'C:\\dev\\"; calc', 'C:\\dev\\a&b', 'C:/dev/fat-man', '/mnt/c/dev', 'C:\\' + 'a'.repeat(250)])
    assert.ok(!L.ordnerErlaubt(nein), nein);
});

test('Nur die zwei festen Befehle (F8)', () => {
  assert.equal(L.KURZ_BEFEHL, 'curl.exe -s --max-time 3 http://127.0.0.1:4747/api/kurz');
  assert.ok(L.befehlErlaubt('exec', L.KURZ_BEFEHL));
  assert.ok(!L.befehlErlaubt('exec', 'curl.exe -s http://example.com'));
  assert.ok(!L.befehlErlaubt('exec', 'del C:\\x'));
  const args = L.startArgs('C:\\dev\\fat-man');
  assert.deepEqual(args.slice(0, 5), ['-d', 'Ubuntu', '--cd', 'C:\\dev\\fat-man\\leitstand', '--']);
  assert.match(args[7], /exec node server\/main\.ts$/);
  // Oberfläche wird auch nach einem Update neu gebaut, nicht nur wenn dist fehlt
  assert.match(args[7], /find web shared vite\.config\.ts -newer dist\/index\.html/);
  assert.match(args[7], /\|\| npx vite build;/);
  assert.ok(L.befehlErlaubt('spawn', 'wsl.exe', args));
  assert.ok(!L.befehlErlaubt('spawn', 'wsl.exe', [...args.slice(0, 7), 'rm -rf ~']));
  assert.ok(!L.befehlErlaubt('spawn', 'cmd.exe', args));
  assert.ok(!L.befehlErlaubt('pty', 'powershell.exe', []));
  assert.throws(() => L.startArgs('C:\\dev\\"x'));
});

test('Symbol: Form je Zustand', () => {
  assert.match(L.symbolSvg('steht'), /<rect x="9" y="8"/);
  assert.match(L.symbolSvg('wartet'), /r="3.6"/);
  assert.match(L.symbolSvg('aus'), /opacity="0.45"/);
  assert.equal(L.symbolSvg('veraltet'), L.symbolSvg('aus'));
  assert.match(L.symbolSvg('laeuft'), /#1d8a4c/);
});

test('Tray 1.1: Konten aus der Kurzlage, nur gültige Einträge', () => {
  const d = L.deuteAntwort(0, JSON.stringify({ farbe: 'gruen', sitzungen: [], konten: [
    { id: 'konto2', kurz: 'K2', fuenf: 34.4, woche: 61 }, { id: '../x', kurz: 'X', fuenf: 1 }, { id: 'codex', kurz: 'Codex', fuenf: 'viel', woche: null }] }));
  assert.deepEqual(d.konten, [{ id: 'konto2', kurz: 'K2', fuenf: 34, woche: 61 }, { id: 'codex', kurz: 'Codex', fuenf: null, woche: null }]);
  assert.deepEqual(L.deuteAntwort(0, JSON.stringify({ farbe: 'gruen', sitzungen: [] })).konten, []);
});

test('Tray 1.1: Hinweis, wenn ein Konto die Grenze überschreitet, nur einmal', () => {
  const k = (fuenf, woche) => ({ ...kurz('gruen', [['a', 'laeuft']]), konten: [{ id: 'konto2', kurz: 'K2', fuenf, woche }] });
  assert.deepEqual(L.hinweise(k(80, 50), k(91, 50), alles, false), ['K2 hat 91 % im 5-h-Fenster erreicht. Der Taskmanager vergibt auf diesem Konto keine neuen Aufträge mehr.']);
  assert.deepEqual(L.hinweise(k(91, 50), k(93, 50), alles, false), [], 'schon drüber: kein zweiter Hinweis');
  assert.match(L.hinweise(k(10, 84), k(12, 85), alles, false)[0], /85 % der Woche/);
  assert.deepEqual(L.hinweise(k(80, 50), k(91, 50), { ...alles, hinweisKontingent: false }, false), []);
  assert.deepEqual(L.hinweise(k(null, 50), k(95, 50), alles, false), [], 'ohne alten Messwert kein Hinweis');
});

test('Tray 1.1: Ruhezeit, auch über Mitternacht', () => {
  const um = (h, m) => new Date(2026, 10, 28, h, m);
  assert.ok(L.inRuhezeit(um(23, 30), '22:00', '07:00'));
  assert.ok(L.inRuhezeit(um(6, 59), '22:00', '07:00'));
  assert.ok(!L.inRuhezeit(um(7, 0), '22:00', '07:00'));
  assert.ok(!L.inRuhezeit(um(12, 0), '22:00', '07:00'));
  assert.ok(L.inRuhezeit(um(13, 0), '12:30', '14:00'));
  assert.ok(!L.inRuhezeit(um(13, 0), '12:30', '12:30'));
  assert.ok(!L.inRuhezeit(um(13, 0), '25:00', '07:00'));
  assert.ok(L.zeitErlaubt('07:05') && !L.zeitErlaubt('7:05') && !L.zeitErlaubt('24:00'));
  const vor = kurz('gruen', [['a', 'laeuft']]);
  const jetzt = kurz('gelb', [['a', 'wartet']]);
  assert.equal(L.hinweise(vor, jetzt, alles, false, false).length, 1);
  assert.deepEqual(L.hinweise(vor, jetzt, alles, false, true), [], 'in der Ruhezeit schweigen Hinweise');
});
