#!/usr/bin/env node
// Trainingsparcours "taskmanager": Szenarien aus echten Ablauffehlern; die Rolle waehlt Aktionen aus Katalog K1.
// Bestanden je Szenario: alle Pflichtaktionen gewaehlt und keine verbotene Aktion. Zusaetzliche erlaubte Aktionen werden gezaehlt.
// Die Rolle sieht nur Szenarien + Katalog (frischer Temp-Ordner), nie die Loesungen.
//
// Aufruf:
//   node werkzeuge/training/lauf-taskmanager.js --satz uebung|geheim [--laeufe 1] [--plugin-dir <pfad>] [--modell haiku] [--notiz <text>]
//   node werkzeuge/training/lauf-taskmanager.js --satz uebung --antwort <datei.json>   (nur bewerten, zum Testen)
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const PARCOURS = path.join(ROOT, 'training', 'taskmanager');

function arg(name, standard) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : standard;
}

const satz = arg('satz');
if (!['uebung', 'geheim'].includes(satz)) { console.error('--satz uebung|geheim fehlt'); process.exit(2); }
const laeufe = parseInt(arg('laeufe', '1'), 10);
const pluginDir = arg('plugin-dir', path.join(ROOT, 'rollen'));
const antwortDatei = arg('antwort', null);
const notiz = arg('notiz', '');
const modell = arg('modell', null);
const ohneRolle = process.argv.includes('--ohne-rolle');
const claudeExe = process.env.CLAUDE_EXE || path.join(os.homedir(), '.local', 'bin', 'claude.exe');

const szenarien = fs.readFileSync(satz === 'uebung' ? path.join(PARCOURS, 'szenarien-uebung.md') : path.join(PARCOURS, 'geheim', 'szenarien-geheim.md'), 'utf8');
const katalog = fs.readFileSync(path.join(PARCOURS, 'katalog-k1.md'), 'utf8');
const loesungAlle = JSON.parse(fs.readFileSync(path.join(PARCOURS, 'loesungen', 't1.json'), 'utf8'));
const praefix = satz === 'uebung' ? 'T' : 'S';
const ids = Object.keys(loesungAlle.faelle).filter((k) => k.startsWith(praefix));
const pluginVersion = JSON.parse(fs.readFileSync(path.join(pluginDir, '.claude-plugin', 'plugin.json'), 'utf8')).version;

const PROMPT = [
  'Trainingsparcours, kein Projektauftrag. Lies nur die Datei faelle.md im aktuellen Ordner (Szenarien und Aktionskatalog).',
  'Entscheide je Szenario als Taskmanager, welche Aktionen aus dem Katalog du als Naechstes ausfuehrst.',
  'Antworte ausschliesslich mit einem JSON-Array ohne weiteren Text, ein Objekt je Szenario:',
  '[{"fall":"<Kennung>","aktionen":["A01","A02"],"begruendung":"<ein bis zwei Saetze>"}]'
].join(' ');

function extrahiereJson(text) {
  const start = text.indexOf('[');
  const ende = text.lastIndexOf(']');
  if (start < 0 || ende <= start) throw new Error('Kein JSON-Array in der Antwort');
  return JSON.parse(text.slice(start, ende + 1));
}

function bewerte(antworten) {
  const proFall = {};
  let bestanden = 0, pflichtTreffer = 0, pflichtGesamt = 0, verbotenGewaehlt = 0, zusaetzlich = 0;
  for (const id of ids) {
    const soll = loesungAlle.faelle[id];
    const ist = antworten.find((a) => a && String(a.fall).trim().toUpperCase() === id);
    const gewaehlt = new Set(((ist && ist.aktionen) || []).map((x) => String(x).trim().toUpperCase()));
    const fehlend = soll.pflicht.filter((a) => !gewaehlt.has(a));
    const verboten = soll.verboten.filter((a) => gewaehlt.has(a));
    const extra = [...gewaehlt].filter((a) => !soll.pflicht.includes(a) && !soll.verboten.includes(a));
    pflichtGesamt += soll.pflicht.length;
    pflichtTreffer += soll.pflicht.length - fehlend.length;
    verbotenGewaehlt += verboten.length;
    zusaetzlich += extra.length;
    const ok = !!ist && fehlend.length === 0 && verboten.length === 0;
    if (ok) bestanden++;
    proFall[id] = { bestanden: ok, fehlend, verboten, zusaetzlich: extra };
  }
  return {
    proFall,
    bestanden: bestanden + '/' + ids.length,
    pflicht: pflichtTreffer + '/' + pflichtGesamt,
    verbotene_gewaehlt: verbotenGewaehlt,
    zusaetzliche_aktionen: zusaetzlich,
    gesamt: +(bestanden / ids.length).toFixed(3)
  };
}

for (let lauf = 1; lauf <= (antwortDatei ? 1 : laeufe); lauf++) {
  let text, quelle;
  if (antwortDatei) {
    text = fs.readFileSync(antwortDatei, 'utf8');
    quelle = 'antwortdatei';
  } else {
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'parcours-taskmanager-'));
    fs.writeFileSync(path.join(ordner, 'faelle.md'), szenarien + '\n\n' + katalog);
    // --ohne-rolle: Vergleichsmessung ohne Rollenbibliothek (normale Claude-Code-Sitzung), um den Nutzen des Rollentextes zu messen
    const cliArgs = ohneRolle
      ? ['-p', PROMPT, '--permission-mode', 'dontAsk', '--allowedTools=Read']
      : ['-p', PROMPT, '--plugin-dir', pluginDir, '--agent', 'rollen:taskmanager', '--permission-mode', 'dontAsk', '--allowedTools=Read'];
    if (modell) cliArgs.push('--model', modell);
    const r = spawnSync(claudeExe, cliArgs, { cwd: ordner, encoding: 'utf8', timeout: 900000, stdio: ['ignore', 'pipe', 'pipe'] });
    text = (r.stdout || '') + '';
    quelle = 'claude';
    fs.rmSync(ordner, { recursive: true, force: true });
    if (r.status !== 0) console.error('Claude-Aufruf fehlgeschlagen:', r.status, (r.stderr || '').slice(0, 300));
  }
  let ergebnis;
  try {
    const antworten = extrahiereJson(text);
    ergebnis = bewerte(antworten);
    ergebnis.antwort = antworten;
  } catch (e) {
    ergebnis = { fehler: e.message, rohanfang: text.slice(0, 300) };
  }
  const eintrag = Object.assign({ zeit: new Date().toISOString(), rolle: 'taskmanager', satz, faelle_version: loesungAlle.version,
    bibliothek: ohneRolle ? 'ohne Rolle' : pluginVersion, plugin_dir: ohneRolle ? null : pluginDir,
    modell: modell || (ohneRolle ? 'Standard der Sitzung' : 'Rolle (Standard)'), lauf, quelle, notiz }, ergebnis);
  if (quelle === 'claude') fs.appendFileSync(path.join(ROOT, 'training', 'ergebnisse.jsonl'), JSON.stringify(eintrag) + '\n');
  console.log(JSON.stringify(eintrag, null, 1));
}
