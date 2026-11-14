#!/usr/bin/env node
// PreToolUse-Hook (aus der Rollenbibliothek): sperrt Datei-Schreibwerkzeuge (Write, Edit, MultiEdit, NotebookEdit)
// auf den Steuerordner des Projekts. Der Steuerordner steht in .claude/schutz.json neben diesem Ordner.
// Vertrag: JSON auf stdin; Exit 0 = erlauben, Exit 2 = sperren (stderr an Claude).
// Eigene Fehler (kaputte Eingabe, fehlende/kaputte schutz.json) sperren vorsorglich (fail-closed).
// Grenze: Bash-/PowerShell-Befehle werden nicht geprueft; ein fehlendes Skript selbst sperrt nicht (fail-open).
'use strict';

const fs = require('fs');
const path = require('path');

function normalize(p) {
  return path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

function decide(raw, schutz) {
  let input;
  try { input = JSON.parse(raw); } catch (e) {
    return { code: 2, msg: 'Schutz-Hook: Eingabe nicht lesbar, Schreibzugriff vorsorglich gesperrt (fail-closed).' };
  }
  if (!schutz || typeof schutz.steuerordner !== 'string' || !schutz.steuerordner) {
    return { code: 2, msg: 'Schutz-Hook: .claude/schutz.json fehlt oder ist ungueltig, Schreibzugriff vorsorglich gesperrt.' };
  }
  const ti = (input && input.tool_input) || {};
  const target = ti.file_path || ti.notebook_path || ti.path;
  if (!target || typeof target !== 'string') return { code: 0 };
  const base = typeof input.cwd === 'string' ? input.cwd : process.cwd();
  const abs = path.isAbsolute(target) ? target : path.join(base, target);
  const t = normalize(abs);
  const s = normalize(schutz.steuerordner);
  if (t === s || t.startsWith(s + '/')) {
    return { code: 2, msg: 'Schutz-Hook: Schreiben in den Steuerordner ' + schutz.steuerordner + ' ist aus dem Produkt-Repo gesperrt. Register und Status schreibt nur der Taskmanager. Ziel: ' + target };
  }
  return { code: 0 };
}

function ladeSchutz() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'schutz.json'), 'utf8'));
  } catch (e) { return null; }
}

if (require.main === module) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { raw += c; });
  process.stdin.on('end', () => {
    let r;
    try { r = decide(raw, ladeSchutz()); } catch (e) {
      r = { code: 2, msg: 'Schutz-Hook: interner Fehler, vorsorglich gesperrt: ' + e.message };
    }
    if (r.msg) process.stderr.write(r.msg + '\n');
    process.exit(r.code);
  });
}

module.exports = { decide };
