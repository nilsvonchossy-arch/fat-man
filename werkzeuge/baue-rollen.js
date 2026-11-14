#!/usr/bin/env node
// Baut rollen/agents/*.md aus quellen/rollen/*.md + quellen/grundlage.md + regeln/grundregeln-vNNN.md.
// Einzige Quelle der Wahrheit sind die Dateien unter quellen/ und regeln/; rollen/agents/ wird erzeugt.
// Aufruf: node werkzeuge/baue-rollen.js            (bauen)
//         node werkzeuge/baue-rollen.js --pruefen  (nur pruefen, ob die erzeugten Dateien aktuell sind; Exit 1 sonst)
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, 'rollen', '.claude-plugin', 'plugin.json'), 'utf8'));
const regelnDir = path.join(ROOT, 'regeln');
const regelDatei = fs.readdirSync(regelnDir).filter((f) => /^grundregeln-v\d{3}\.md$/.test(f)).sort().pop();
if (!regelDatei) throw new Error('Keine regeln/grundregeln-vNNN.md gefunden');
const regelVersion = regelDatei.match(/v(\d{3})/)[1];
const grundlage = fs.readFileSync(path.join(ROOT, 'quellen', 'grundlage.md'), 'utf8').trim();
const regeln = fs.readFileSync(path.join(regelnDir, regelDatei), 'utf8').trim();

const quellDir = path.join(ROOT, 'quellen', 'rollen');
const zielDir = path.join(ROOT, 'rollen', 'agents');
fs.mkdirSync(zielDir, { recursive: true });

const pruefen = process.argv.includes('--pruefen');
let veraltet = 0;

for (const datei of fs.readdirSync(quellDir).filter((f) => f.endsWith('.md')).sort()) {
  const text = fs.readFileSync(path.join(quellDir, datei), 'utf8').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('Frontmatter fehlt in ' + datei);
  const [, frontmatter, body] = m;
  if (!/^name:\s*\S+/m.test(frontmatter) || !/^description:\s*\S+/m.test(frontmatter)) {
    throw new Error('name/description fehlt in ' + datei);
  }
  const ausgabe = [
    '---',
    frontmatter,
    '---',
    '',
    '<!-- Erzeugt von werkzeuge/baue-rollen.js – nicht von Hand bearbeiten. Quelle: quellen/rollen/' + datei + ' -->',
    '',
    body.trim(),
    '',
    grundlage,
    '',
    regeln,
    '',
    '---',
    'Stand: Bibliothek rollen v' + plugin.version + ' · Grundregeln V' + regelVersion,
    ''
  ].join('\n');
  const ziel = path.join(zielDir, datei);
  const alt = fs.existsSync(ziel) ? fs.readFileSync(ziel, 'utf8') : null;
  if (pruefen) {
    if (alt !== ausgabe) { console.log('VERALTET: rollen/agents/' + datei); veraltet++; }
  } else if (alt !== ausgabe) {
    fs.writeFileSync(ziel, ausgabe);
    console.log('gebaut: rollen/agents/' + datei);
  }
}

if (pruefen) {
  console.log(veraltet ? veraltet + ' Datei(en) veraltet' : 'alle Rollen aktuell (v' + plugin.version + ', Grundregeln V' + regelVersion + ')');
  process.exit(veraltet ? 1 : 0);
}
