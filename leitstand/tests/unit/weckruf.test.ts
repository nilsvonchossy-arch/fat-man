// Weckruf für stillstehende Teams: Der Leitstand liest bruecke/weckruf.json der Brücke (fm_weckruf.py) und zeigt
// „steht seit …, Grund …, nächster Weckruf um …“. Nach einer Erinnerung wartet die Sitzung auf Nils.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { demoLage } from '../../server/demo.ts';
import { sitzungAus, stillstandAus } from '../../server/quellen.ts';

const mitOrdner = (f: (u: { heim: string; projekte: string; sitzung: string }, steuer: string) => void) => () => {
  const heim = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-weckruf-'));
  const u = { heim, projekte: path.join(heim, 'projekte'), sitzung: 'fatman' };
  const steuer = path.join(u.projekte, 'p-control');
  fs.mkdirSync(path.join(steuer, 'bruecke'), { recursive: true });
  fs.mkdirSync(path.join(u.projekte, 'p'), { recursive: true });
  try { f(u, steuer); } finally { fs.rmSync(heim, { recursive: true, force: true }); }
};
const schreibe = (steuer: string, w: Record<string, unknown>) => fs.writeFileSync(path.join(steuer, 'bruecke', 'weckruf.json'), JSON.stringify(w));
const JETZT = Date.UTC(2026, 10, 30, 2, 0, 0);
const S = JETZT / 1000;

describe('Stillstand aus weckruf.json', () => {
  it('liest Stand, Grund und nächsten Weckruf; ohne Stillstand oder ohne Datei nichts', mitOrdner((_u, s) => {
    expect(stillstandAus(s, JETZT)).toBeNull();
    schreibe(s, { zeit_s: S - 20, still: true, seit: S - 3600, grund: 'alle Konten mit Rollen über der Grenze 90 % oder ohne Messwert', naechster: S + 1800, weckrufe: 0, erinnert: null, offen: 3 });
    expect(stillstandAus(s, JETZT)).toEqual({ seit: new Date((S - 3600) * 1000).toISOString(), grund: 'alle Konten mit Rollen über der Grenze 90 % oder ohne Messwert',
      naechster: new Date((S + 1800) * 1000).toISOString(), weckrufe: 0, erinnert: null, offen: 3 });
    schreibe(s, { zeit_s: S - 20, still: false, grund: 'Team arbeitet' });
    expect(stillstandAus(s, JETZT)).toBeNull();
  }));

  it('veraltete Datei (Brücke läuft nicht) und kaputte Werte werden nicht gezeigt', mitOrdner((_u, s) => {
    schreibe(s, { zeit_s: S - 11 * 60, still: true, seit: S - 3600, grund: 'x', naechster: null, weckrufe: 1, erinnert: null, offen: 1 });
    expect(stillstandAus(s, JETZT)).toBeNull();
    schreibe(s, { zeit_s: S, still: true, seit: 'gestern', grund: 'x' });
    expect(stillstandAus(s, JETZT)).toBeNull();
    fs.writeFileSync(path.join(s, 'bruecke', 'weckruf.json'), '{kaputt');
    expect(stillstandAus(s, JETZT)).toBeNull();
  }));

  it('nach der Erinnerung an Nils wartet die Sitzung auf ihn, mit Eintrag unter „Wartet auf dich“', mitOrdner((u, s) => {
    fs.writeFileSync(path.join(s, 'bruecke', 'team.json'), JSON.stringify({ projekt: 'p', mitglieder: {
      taskmanager: { rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet', pane_id: 'w1:p1' },
      'worker-1': { rolle: 'developer', konto: 'codex', modell: 'gpt-6.2-sol', pane_id: 'w1:p2' } } }));
    fs.writeFileSync(path.join(s, 'bruecke', 'status.json'), JSON.stringify({ mitglieder: { taskmanager: { status: 'idle' }, 'worker-1': { status: 'idle' } } }));
    const jetzt = Date.now() / 1000;
    schreibe(s, { zeit_s: jetzt, still: true, seit: jetzt - 2 * 3600, grund: 'auch 3 Weckrufe brachten keinen Fortschritt', naechster: null, weckrufe: 3, erinnert: jetzt - 60, offen: 4 });
    const { sitzung, fragen } = sitzungAus(u, 'p', new Map());
    expect(sitzung.zustand).toBe('wartet');
    expect(sitzung.stillstand).toMatchObject({ weckrufe: 3, offen: 4, naechster: null });
    expect(fragen).toEqual([expect.objectContaining({ art: 'stillstand', von: 'taskmanager', text: expect.stringContaining('4 Aufträge sind offen. Grund: auch 3 Weckrufe brachten keinen Fortschritt') })]);
    // ohne Erinnerung: läuft weiter, Stillstand nur als Hinweis
    schreibe(s, { zeit_s: jetzt, still: true, seit: jetzt - 600, grund: 'niemand vergibt die offenen Aufträge', naechster: jetzt + 300, weckrufe: 0, erinnert: null, offen: 4 });
    const ohne = sitzungAus(u, 'p', new Map());
    expect(ohne.sitzung.zustand).toBe('laeuft');
    expect(ohne.fragen).toEqual([]);
    expect(ohne.sitzung.stillstand?.naechster).toBe(new Date((jetzt + 300) * 1000).toISOString());
  }));

  it('Vorführdaten: fm-probe steht mit geplantem Weckruf', () => {
    const fm = demoLage().sitzungen.find((x) => x.projekt === 'fm-probe')!;
    expect(fm.stillstand).toMatchObject({ weckrufe: 1, erinnert: null, offen: 2 });
    expect(fm.team.some((m) => m.zustand === 'arbeitet')).toBe(false);
  });
});
