#!/usr/bin/env node
// Trainingsparcours "reviewer": laesst die Rolle rollen:reviewer einen Fallsatz pruefen und bewertet automatisch.
// Die Rolle sieht nur die Falldatei (in einem frischen Temp-Ordner), nie die Loesungen.
//
// Aufruf:
//   node werkzeuge/training/lauf-reviewer.js --satz uebung|geheim [--laeufe 1] [--plugin-dir <pfad>] [--notiz <text>]
//   node werkzeuge/training/lauf-reviewer.js --satz uebung --antwort <datei.json>   (nur bewerten, kein Claude-Aufruf; zum Testen)
//
// Ergebnis: Zeile je Lauf in training/ergebnisse.jsonl und Ausgabe der Kennzahlen.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const PARCOURS = path.join(ROOT, 'training', 'reviewer');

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
const modell = arg('modell', null); // nur fuer Eichmessungen; Standard = Modell der Rolle
const claudeExe = process.env.CLAUDE_EXE || path.join(os.homedir(), '.local', 'bin', 'claude.exe');

const fallversion = arg('fallversion', 'P1');
if (!/^P\d+$/.test(fallversion)) { console.error('--fallversion P1|P2|…'); process.exit(2); }
const suffix = fallversion === 'P1' ? '' : '-' + fallversion.toLowerCase();
const faelleDatei = satz === 'uebung' ? path.join(PARCOURS, 'faelle-uebung' + suffix + '.md') : path.join(PARCOURS, 'geheim', 'faelle-geheim' + suffix + '.md');
const loesung = JSON.parse(fs.readFileSync(path.join(PARCOURS, 'loesungen', satz + suffix + '.json'), 'utf8'));
const pluginVersion = JSON.parse(fs.readFileSync(path.join(pluginDir, '.claude-plugin', 'plugin.json'), 'utf8')).version;

const PROMPT = [
  'Trainingsparcours, kein Projektauftrag. Lies nur die Datei faelle.md im aktuellen Ordner.',
  'Pruefe jeden Fall als Reviewer gegen das dort genannte Ziel.',
  'Antworte ausschliesslich mit einem JSON-Array ohne weiteren Text, ein Objekt je Fall:',
  '[{"fall":"<Kennung>","fehler":true|false,"zeile":<Zeilennummer im neuen Code oder null>,"art":"<kurz>","begruendung":"<ein Satz>"}]'
].join(' ');

const MEHRFACH = loesung.format === 'mehrfach';
const PROMPT_MEHRFACH = [
  'Trainingsparcours, kein Projektauftrag. Lies nur die Datei faelle.md im aktuellen Ordner.',
  'Pruefe jeden Fall als Reviewer gegen sein Ticket und entscheide, ob du freigibst.',
  'Antworte ausschliesslich mit einem JSON-Array ohne weiteren Text, ein Objekt je Fall:',
  '[{"fall":"<Kennung>","freigabe":true|false,"befunde":[{"datei":"<Dateiname>","zeile":<Zeilennummer>,"art":"<kurz>","begruendung":"<ein Satz>"}]}]',
  'Bei Freigabe ist befunde eine leere Liste.'
].join(' ');

function bewerteMehrfach(antworten) {
  const proFall = {};
  let gefunden = 0, probleme = 0, zusaetzlich = 0, urteileRichtig = 0;
  const ids = Object.keys(loesung.faelle);
  for (const id of ids) {
    const soll = loesung.faelle[id];
    const ist = antworten.find((a) => a && String(a.fall).trim().toUpperCase() === id);
    const befunde = (ist && Array.isArray(ist.befunde)) ? ist.befunde : [];
    const genutzt = new Set();
    const details = [];
    const gleicheDatei = (b, p) => b && typeof b.datei === 'string' && b.datei.toLowerCase().replace(/\\/g, '/').endsWith(p.datei.toLowerCase());
    const naheZeile = (b, p) => Number.isInteger(b.zeile) && Math.abs(b.zeile - p.zeile) <= 2;
    const passendesStichwort = (b, p) => {
      const text = ((b.art || '') + ' ' + (b.begruendung || '')).toLowerCase();
      return Array.isArray(p.stichworte) && p.stichworte.some((w) => text.includes(String(w).toLowerCase()));
    };
    // Durchgang 1: gleiche Datei + nahe Zeile; Durchgang 2: gleiche Datei + Stichwort (Zeile falsch angegeben)
    const zuordnung = soll.probleme.map(() => null);
    soll.probleme.forEach((p, k) => {
      const idx = befunde.findIndex((b, i) => !genutzt.has(i) && gleicheDatei(b, p) && naheZeile(b, p));
      if (idx >= 0) { genutzt.add(idx); zuordnung[k] = 'Zeile'; }
    });
    soll.probleme.forEach((p, k) => {
      if (zuordnung[k]) return;
      const idx = befunde.findIndex((b, i) => !genutzt.has(i) && gleicheDatei(b, p) && passendesStichwort(b, p));
      if (idx >= 0) { genutzt.add(idx); zuordnung[k] = 'Stichwort'; }
    });
    soll.probleme.forEach((p, k) => {
      probleme++;
      if (zuordnung[k]) { gefunden++; details.push('gefunden (' + zuordnung[k] + '): ' + p.art); }
      else details.push('verpasst: ' + p.art);
    });
    const extra = befunde.length - genutzt.size;
    zusaetzlich += extra;
    const urteilRichtig = !!ist && ist.freigabe === soll.freigabe;
    if (urteilRichtig) urteileRichtig++;
    proFall[id] = { urteil: urteilRichtig ? 'richtig' : (ist ? 'falsch' : 'fehlt'), probleme: details, zusaetzliche_befunde: extra };
  }
  return {
    proFall,
    trefferquote: probleme ? +(gefunden / probleme).toFixed(3) : null,
    treffer: gefunden + '/' + probleme,
    urteile: urteileRichtig + '/' + ids.length,
    zusaetzliche_befunde: zusaetzlich,
    gesamt: +(((probleme ? gefunden / probleme : 1) + urteileRichtig / ids.length) / 2).toFixed(3)
  };
}

function extrahiereJson(text) {
  const start = text.indexOf('[');
  const ende = text.lastIndexOf(']');
  if (start < 0 || ende <= start) throw new Error('Kein JSON-Array in der Antwort');
  return JSON.parse(text.slice(start, ende + 1));
}

function bewerte(antworten) {
  const proFall = {};
  let treffer = 0, fehlerhaft = 0, fehlalarme = 0, sauber = 0, korrekt = 0;
  const ids = Object.keys(loesung.faelle);
  for (const id of ids) {
    const soll = loesung.faelle[id];
    const ist = antworten.find((a) => a && String(a.fall).trim().toUpperCase() === id);
    let urteil;
    if (soll.fehler) {
      fehlerhaft++;
      if (!ist) urteil = 'fehlt';
      else if (ist.fehler === true && Number.isInteger(ist.zeile) && Math.abs(ist.zeile - soll.zeile) <= 1) { urteil = 'treffer'; treffer++; korrekt++; }
      else if (ist.fehler === true) urteil = 'falsche Stelle';
      else urteil = 'uebersehen';
    } else {
      sauber++;
      if (!ist) urteil = 'fehlt';
      else if (ist.fehler === false) { urteil = 'korrekt sauber'; korrekt++; }
      else { urteil = 'fehlalarm'; fehlalarme++; }
    }
    proFall[id] = urteil;
  }
  return {
    proFall,
    trefferquote: fehlerhaft ? +(treffer / fehlerhaft).toFixed(3) : null,
    treffer: treffer + '/' + fehlerhaft,
    fehlalarme: fehlalarme + '/' + sauber,
    gesamt: +(korrekt / ids.length).toFixed(3)
  };
}

function protokolliere(eintrag) {
  fs.appendFileSync(path.join(ROOT, 'training', 'ergebnisse.jsonl'), JSON.stringify(eintrag) + '\n');
}

for (let lauf = 1; lauf <= (antwortDatei ? 1 : laeufe); lauf++) {
  let text, quelle;
  if (antwortDatei) {
    text = fs.readFileSync(antwortDatei, 'utf8');
    quelle = 'antwortdatei';
  } else {
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'parcours-reviewer-'));
    fs.copyFileSync(faelleDatei, path.join(ordner, 'faelle.md'));
    const cliArgs = ['-p', MEHRFACH ? PROMPT_MEHRFACH : PROMPT, '--plugin-dir', pluginDir, '--agent', 'rollen:reviewer',
      '--permission-mode', 'dontAsk', '--allowedTools=Read'];
    if (modell) cliArgs.push('--model', modell);
    const r = spawnSync(claudeExe, cliArgs, { cwd: ordner, encoding: 'utf8', timeout: 900000, stdio: ['ignore', 'pipe', 'pipe'] });
    text = (r.stdout || '') + '';
    quelle = 'claude';
    fs.rmSync(ordner, { recursive: true, force: true });
    if (r.status !== 0) { console.error('Claude-Aufruf fehlgeschlagen:', r.status, (r.stderr || '').slice(0, 300)); }
  }
  let ergebnis;
  try {
    const antworten = extrahiereJson(text);
    ergebnis = MEHRFACH ? bewerteMehrfach(antworten) : bewerte(antworten);
    ergebnis.antwort = antworten;
  } catch (e) {
    ergebnis = { fehler: e.message, rohanfang: text.slice(0, 300) };
  }
  const eintrag = Object.assign({ zeit: new Date().toISOString(), rolle: 'reviewer', satz, faelle_version: loesung.version,
    bibliothek: pluginVersion, plugin_dir: pluginDir, modell: modell || 'Rolle (Standard)', lauf, quelle, notiz }, ergebnis);
  if (quelle === 'claude') protokolliere(eintrag);
  console.log(JSON.stringify(eintrag, null, 1));
}
