// Lernen (AP11): Auswertungen der Projekte und Wissen über Projekte lesen; Entscheidungen von Nils über fm-auswertung.py
// schreiben lassen (einziger Schreiber des Wissens, mit Dateisperre). Nur ungeschützte, vorhandene Projekte (R-013).
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { geschuetzt } from '../shared/logik.ts';
import type { Auswertung, LernenAntwort, Wissen } from '../shared/typen.ts';
import { steuerVon, type Umgebung } from './quellen.ts';
import { FAT_MAN } from './teamstart.ts';

const run = promisify(execFile);

function liesJson<T>(p: string): T | null {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) as T; } catch { return null; }
}
function jsonZeilen<T>(p: string): T[] {
  let text = '';
  try { text = fs.readFileSync(p, 'utf8'); } catch { return []; }
  const out: T[] = [];
  for (const z of text.split('\n')) { if (!z.trim()) continue; try { out.push(JSON.parse(z) as T); } catch { /* kaputte Zeile */ } }
  return out;
}

export const lernOrdner = (zustand: string) => path.join(zustand, 'lernen');

/** Wissen über alle Projekte (wie fm_lernen.wissen_lesen). Je Projekt zählt die letzte Auswertung. */
export function wissenLesen(zustand: string): Wissen {
  const o = lernOrdner(zustand);
  const letzte = new Map<string, Wissen['projekte'][number]>();
  for (const z of jsonZeilen<Wissen['projekte'][number]>(path.join(o, 'projekte.jsonl'))) if (z?.projekt && !geschuetzt(z.projekt)) letzte.set(z.projekt, z);
  return {
    projekte: [...letzte.values()].sort((a, b) => String(b.zeit).localeCompare(String(a.zeit))),
    kalibrierung: liesJson<Wissen['kalibrierung']>(path.join(o, 'kalibrierung.json')) || { werte: {} },
    startvorschlag: liesJson<Wissen['startvorschlag']>(path.join(o, 'startvorschlag.json')),
    aenderungen: liesJson<{ liste: Wissen['aenderungen'] }>(path.join(o, 'aenderungen.json'))?.liste || [],
    entscheidungen: liesJson<Wissen['entscheidungen']>(path.join(o, 'entscheidungen.json')) || {},
    vorlagen: liesJson<Wissen['vorlagen']>(path.join(o, 'vorlagen.json')) || {},
    muster: liesJson<{ muster: Wissen['muster'] }>(path.join(o, 'muster.json'))?.muster || [],
  };
}

/** Wirkt die Kalibrierung im Assistenten? Nils kann sie im Leitstand abschalten (Rücknahme Stufe 1). */
export function kalibrierungAktiv(w: Wissen): boolean {
  return w.entscheidungen?.kalibrierung_aus !== true;
}

/** Projekte mit Auswertung (neueste zuerst) und die letzte Auswertung des gewählten Projekts. */
export function lernenLesen(u: Umgebung, zustand: string, projekt: string | null): LernenAntwort | null {
  let namen: string[] = [];
  try { namen = fs.readdirSync(u.projekte).filter((n) => n.endsWith('-control')).map((n) => n.slice(0, -8)).filter((n) => steuerVon(u, n)); } catch { /* keiner */ }
  const mit = namen
    .map((n) => ({ n, a: liesJson<Auswertung>(path.join(u.projekte, `${n}-control`, 'auswertung', 'letzte.json')) }))
    .filter((x) => x.a?.id)
    .sort((x, y) => String(y.a!.zeit).localeCompare(String(x.a!.zeit)));
  if (projekt && !steuerVon(u, projekt)) return null;
  const gewaehlt = projekt ? mit.find((x) => x.n === projekt)?.a ?? null : mit[0]?.a ?? null;
  const wissen = wissenLesen(zustand);
  const entschieden: LernenAntwort['entschieden'] = {};
  if (gewaehlt) {
    for (const [k, v] of Object.entries(wissen.entscheidungen)) {
      const aktion = (v as { aktion?: string })?.aktion;
      if (k.startsWith(`${gewaehlt.id}/`) && (aktion === 'uebernehmen' || aktion === 'verwerfen')) entschieden[k.slice(gewaehlt.id.length + 1)] = aktion;
    }
  }
  return { projekte: mit.map((x) => x.n), auswertung: gewaehlt, wissen, entschieden };
}

const EMPFEHLUNG = /^[a-z0-9][a-z0-9._-]{0,80}$/;
const AENDERUNG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\/[a-z0-9][a-z0-9._-]{0,80}$/;

async function werkzeug(args: string[], zustand: string): Promise<{ ok: boolean; fehler?: string; daten?: unknown }> {
  try {
    const r = await run('python3', [path.join(FAT_MAN, 'werkzeuge', 'wsl', 'fm-auswertung.py'), '--zustand', zustand, ...args], { timeout: 120000, maxBuffer: 8 << 20 });
    const zeilen = r.stdout.trim().split('\n');
    let daten: unknown = null;
    try { daten = JSON.parse(zeilen[zeilen.length - 1]); } catch { daten = null; }
    return { ok: true, daten };
  } catch (e) {
    const x = e as { stdout?: string; stderr?: string };
    let fehler = (x.stderr || '').trim().split('\n').pop() || 'Auswertung fehlgeschlagen.';
    try { fehler = JSON.parse((x.stdout || '').trim().split('\n').pop() || '').fehler || fehler; } catch { /* kein JSON */ }
    return { ok: false, fehler };
  }
}

export type LernAktion =
  | { aktion: 'auswerten'; projekt: unknown }
  | { aktion: 'entscheiden'; projekt: unknown; empfehlung: unknown; entscheidung: unknown }
  | { aktion: 'zuruecknehmen'; aenderung: unknown }
  | { aktion: 'kalibrierung'; an: unknown };

/** Knopfdruck im Leitstand (nur mit Kopf X-Fat-Man: 1, wie alle Schreibrouten). Eingaben werden streng geprüft. */
export async function lernenAktion(u: Umgebung, zustand: string, a: LernAktion): Promise<{ ok: boolean; fehler?: string; daten?: unknown }> {
  if (a.aktion === 'auswerten' || a.aktion === 'entscheiden') {
    const s = steuerVon(u, a.projekt);
    if (!s) return { ok: false, fehler: 'Projekt nicht gefunden.' };
    if (a.aktion === 'auswerten') return werkzeug(['auswerten', '--steuer', s, '--anlass', 'abruf'], zustand);
    if (typeof a.empfehlung !== 'string' || !EMPFEHLUNG.test(a.empfehlung)) return { ok: false, fehler: 'Empfehlung ungültig.' };
    if (a.entscheidung !== 'uebernehmen' && a.entscheidung !== 'verwerfen') return { ok: false, fehler: 'Entscheidung: uebernehmen oder verwerfen.' };
    return werkzeug(['entscheiden', '--steuer', s, '--empfehlung', a.empfehlung, '--aktion', a.entscheidung], zustand);
  }
  if (a.aktion === 'zuruecknehmen') {
    if (typeof a.aenderung !== 'string' || !AENDERUNG.test(a.aenderung)) return { ok: false, fehler: 'Änderung ungültig.' };
    return werkzeug(['zuruecknehmen', '--aenderung', a.aenderung], zustand);
  }
  if (a.aktion === 'kalibrierung') {
    if (typeof a.an !== 'boolean') return { ok: false, fehler: 'an fehlt.' };
    return werkzeug(['kalibrierung', a.an ? '--an' : '--aus'], zustand);
  }
  return { ok: false, fehler: 'Unbekannte Aktion.' };
}
