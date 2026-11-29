// Ausbau AP10: reine Logik (Brett, Verlauf, Tempo, Protokoll, Kurzlage mit Konten) und Datenquellen mit echtem Dateisystem.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { brettAus, ereignisAus, kurzLage, spalteAus, tempo, verlaufAus, zeitSek } from '../../shared/logik.ts';
import { demoKonten } from '../../server/demo.ts';
import { brett, entscheidungenOffen, pauseAktiv, pauseSetzen, protokoll, rueckgabe, steuerVon, verlauf } from '../../server/quellen.ts';

describe('Brettspalten aus dem Registerstatus', () => {
  it('ordnet deutsche und englische Werte zu, Unbekanntes bleibt offen', () => {
    expect(spalteAus('abgenommen')).toBe('fertig');
    expect(spalteAus('DONE')).toBe('fertig');
    expect(spalteAus('in prüfung')).toBe('pruefung');
    expect(spalteAus('geliefert')).toBe('pruefung');
    expect(spalteAus('in arbeit')).toBe('arbeit');
    expect(spalteAus('vergeben')).toBe('arbeit');
    expect(spalteAus('wartet auf Nils (Stufe 2)')).toBe('blockiert');
    expect(spalteAus('review-fail')).toBe('blockiert');
    expect(spalteAus('neu')).toBe('offen');
    expect(spalteAus('')).toBe('offen');
  });
  it('liest das Register tolerant, verwirft Ungültiges und markiert Rückgaben', () => {
    const a = brettAus({ tasks: [
      { task_id: 'T-1', titel: 'Erste', status: 'fertig', an: 'worker-1', commit: 'abcdef1234567890' },
      { task_id: '../boese', titel: 'x', status: 'offen' },
      { task_id: 'T-1', titel: 'doppelt', status: 'offen' },
      { id: 'T-2', title: 'Zweite '.repeat(40), status: 'running', assignee: 'pruefer', commit: 'kein-sha' },
      null,
    ] }, new Set(['T-1']));
    expect(a.map((x) => x.id)).toEqual(['T-1', 'T-2']);
    expect(a[0]).toMatchObject({ spalte: 'fertig', an: 'worker-1', commit: 'abcdef123456', rueckgabe: true });
    expect(a[1]).toMatchObject({ spalte: 'arbeit', an: 'pruefer', commit: null, rueckgabe: false });
    expect(a[1].titel.length).toBeLessThanOrEqual(140);
    expect(brettAus(null, new Set())).toEqual([]);
    expect(brettAus({ tasks: 'kaputt' }, new Set())).toEqual([]);
  });
});

describe('Verbrauchsverlauf und Tempo', () => {
  it('Zeiten der Werkzeuge mit +0100 werden gelesen', () => {
    expect(zeitSek('2026-11-28T18:00:00+0100')).toBe(Date.UTC(2026, 10, 28, 17, 0, 0) / 1000);
    expect(zeitSek('quatsch')).toBeNull();
  });
  it('Log in sortierte Punkte, ohne Werte verworfen, Werte begrenzt', () => {
    const p = verlaufAus([
      { zeit: '2026-11-28T18:10:00+0100', fuenf_stunden_prozent: 20, woche_prozent: 50 },
      { zeit: '2026-11-28T18:00:00+0100', fuenf_stunden_prozent: 10 },
      { zeit: '2026-11-28T18:05:00+0100' },
      { zeit: 'kaputt', fuenf_stunden_prozent: 5 },
      { zeit: '2026-11-28T18:20:00+0100', fuenf_stunden_prozent: 140 },
    ]);
    expect(p.map((x) => x.fuenf)).toEqual([10, 20, 100]);
    expect(p[1].woche).toBe(50);
  });
  it('Tempo aus der letzten Stunde, nach Fensterneustart nur der neue Teil', () => {
    const j = 1_800_000_000;
    const ps = [0, 20, 40, 60].map((m) => ({ t: j - 3600 + m * 60, fuenf: 30 + m / 6, woche: null }));
    const tp = tempo(ps, j, 90);
    expect(tp?.proStunde).toBe(10);
    expect(tp?.bisGrenzeMin).toBe(Math.round(((90 - 40) / 10) * 60));
    expect(tempo(ps, j)?.bisGrenzeMin).toBe(Math.round(((70 - 40) / 10) * 60)); // ohne Angabe: Grundregel 16
    const neustart = [{ t: j - 3000, fuenf: 80, woche: null }, { t: j - 1800, fuenf: 5, woche: null }, { t: j, fuenf: 10, woche: null }];
    expect(tempo(neustart, j)?.proStunde).toBe(10);
    expect(tempo([{ t: j - 300, fuenf: 10, woche: null }, { t: j, fuenf: 11, woche: null }], j)).toBeNull();
    expect(tempo([], j)).toBeNull();
  });
});

describe('Protokoll in Klartext', () => {
  const z = '2026-11-28T18:00:00+0100';
  it('übersetzt die Ereignisse der Brücke', () => {
    expect(ereignisAus('p', { zeit: z, art: 'anfrage_angenommen', an: 'worker-1', task_id: 'T-1' })).toMatchObject({ art: 'auftrag', text: 'Auftrag T-1 für worker-1 angenommen', wer: 'worker-1', task: 'T-1' });
    expect(ereignisAus('p', { zeit: z, art: 'auftrag_fertig', an: 'pruefer', task_id: 'T-2', rueckgabe: false, status: 'idle' })?.art).toBe('problem');
    expect(ereignisAus('p', { zeit: z, art: 'zustand', name: 'pruefer', status: 'blocked' })).toMatchObject({ art: 'problem', wer: 'Prüfer' });
    expect(ereignisAus('p', { zeit: z, art: 'pause_gesetzt' })?.art).toBe('pause');
    expect(ereignisAus('p', { zeit: z, art: 'etwas_neues' })?.text).toContain('etwas_neues');
    expect(ereignisAus('p', { zeit: z, art: 'rueckgabe', name: 'w', task_id: '../x' })?.task).toBeNull();
    expect(ereignisAus('p', { art: 'commit' })).toBeNull();
  });
});

describe('Kurzlage mit Konten für den Tray 1.1', () => {
  it('nur bereite oder gemessene Konten, gerundete Prozente, keine weiteren Felder', () => {
    const k = kurzLage({ zeit: 'z', herdr: true, sitzungen: [], konten: demoKonten(0) });
    expect(k.konten.map((x) => x.id)).toEqual(['konto2', 'codex', 'agy']);
    expect(k.konten[0]).toEqual({ id: 'konto2', kurz: 'K2', fuenf: 34, woche: 61 });
    expect(Object.keys(k.konten[0]).sort()).toEqual(['fuenf', 'id', 'kurz', 'woche']);
  });
});

describe('Datenquellen mit echtem Steuerordner', () => {
  const mitOrdner = (f: (u: { heim: string; projekte: string; sitzung: string }, steuer: string) => void) => {
    const heim = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-ausbau-'));
    const u = { heim, projekte: path.join(heim, 'projekte'), sitzung: 'fatman' };
    const steuer = path.join(u.projekte, 'csv-tool-control');
    fs.mkdirSync(path.join(steuer, 'bruecke'), { recursive: true });
    fs.mkdirSync(path.join(u.projekte, 'jub-trainer-control'), { recursive: true });
    try { f(u, steuer); } finally { fs.rmSync(heim, { recursive: true, force: true }); }
  };

  it('Projektnamen werden geprüft, geschützte Projekte bleiben unsichtbar', () => mitOrdner((u) => {
    expect(steuerVon(u, 'csv-tool')).toBeTruthy();
    expect(steuerVon(u, 'jub-trainer')).toBeNull();
    expect(steuerVon(u, '../etc')).toBeNull();
    expect(steuerVon(u, 'gibt-es-nicht')).toBeNull();
    expect(brett(u, 'jub-trainer')).toBeNull();
    expect(protokoll(u, 'jub-trainer')).toBeNull();
  }));

  it('Brett, Rückgabe und Protokoll aus den Dateien', () => mitOrdner((u, s) => {
    fs.writeFileSync(path.join(s, 'tasks.json'), JSON.stringify({ tasks: [{ task_id: 'T-1', titel: 'Eins', status: 'geliefert', an: 'worker-1' }] }));
    fs.mkdirSync(path.join(s, 'rueckgaben'));
    fs.writeFileSync(path.join(s, 'rueckgaben', 'T-1.md'), 'Status: geliefert\nTests grün');
    const b = brett(u, 'csv-tool')!;
    expect(b.auftraege[0]).toMatchObject({ id: 'T-1', spalte: 'pruefung', rueckgabe: true });
    expect(rueckgabe(u, 'csv-tool', 'T-1')?.text).toContain('Tests grün');
    expect(rueckgabe(u, 'csv-tool', '../tasks')).toBeNull();
    expect(rueckgabe(u, 'csv-tool', 'T-9')).toBeNull();
    fs.writeFileSync(path.join(s, 'bruecke', 'ereignisse.jsonl'),
      `${JSON.stringify({ zeit: '2026-11-28T18:00:00+0100', art: 'anfrage_angenommen', an: 'worker-1', task_id: 'T-1' })}\nkaputt\n${JSON.stringify({ zeit: '2026-11-28T18:05:00+0100', art: 'rueckgabe', name: 'worker-1', task_id: 'T-1' })}\n`);
    const e = protokoll(u, 'csv-tool')!;
    expect(e.map((x) => x.art)).toEqual(['rueckgabe', 'auftrag']);
    expect(protokoll(u, null)!.length).toBe(2);
  }));

  it('Verlauf aus log.jsonl, ältere Punkte weggelassen', () => mitOrdner((u, s) => {
    fs.mkdirSync(path.join(s, 'verbrauch', 'konto2'), { recursive: true });
    const jetzt = new Date();
    const vor = (h: number) => new Date(jetzt.getTime() - h * 3600_000).toISOString();
    fs.writeFileSync(path.join(s, 'verbrauch', 'konto2', 'log.jsonl'), [
      { zeit: vor(30), fuenf_stunden_prozent: 1 }, { zeit: vor(2), fuenf_stunden_prozent: 10, woche_prozent: 40 }, { zeit: vor(1), fuenf_stunden_prozent: 20, woche_prozent: 41 },
    ].map((x) => JSON.stringify(x)).join('\n'));
    const v = verlauf(u, 1);
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ konto: 'konto2', name: 'Claude Konto 2' });
    expect(v[0].punkte.map((p) => p.fuenf)).toEqual([10, 20]);
    expect(verlauf(u, 7)[0].punkte).toHaveLength(3);
  }));

  it('Pause nur für Teams mit Brücke, schreibt pause.json und ein Ereignis', () => mitOrdner((u, s) => {
    expect(pauseSetzen(u, 'csv-tool', true).ok).toBe(false);
    fs.writeFileSync(path.join(s, 'bruecke', 'team.json'), '{"projekt":"csv-tool","mitglieder":{}}');
    expect(pauseSetzen(u, 'csv-tool', true)).toEqual({ ok: true });
    expect(pauseAktiv(s)).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(s, 'bruecke', 'pause.json'), 'utf8')).von).toBe('Nils (Leitstand)');
    expect(pauseSetzen(u, 'csv-tool', false)).toEqual({ ok: true });
    expect(pauseAktiv(s)).toBe(false);
    const arten = fs.readFileSync(path.join(s, 'bruecke', 'ereignisse.jsonl'), 'utf8').trim().split('\n').map((z) => JSON.parse(z).art);
    expect(arten).toEqual(['pause_gesetzt', 'pause_aufgehoben']);
    expect(pauseSetzen(u, 'jub-trainer', true).ok).toBe(false);
    fs.writeFileSync(path.join(s, 'bruecke', 'pause.json'), '{"pausiert":"ja"}');
    expect(pauseAktiv(s)).toBe(false);
  }));

  it('Offene Entscheidungen ohne Kopf, „(keine)“ zählt nicht', () => mitOrdner((u, s) => {
    expect(entscheidungenOffen(s)).toBeNull();
    fs.writeFileSync(path.join(s, 'entscheidungen-offen.md'), '# Offene Entscheidungen für Nils – csv-tool\n\nNur Stufe 2 und 3 (Grundregel 14).\n\n(keine)\n');
    expect(entscheidungenOffen(s)).toBeNull();
    fs.writeFileSync(path.join(s, 'entscheidungen-offen.md'), '# Offene Entscheidungen\n\nE-1 Paket installieren?\nEmpfehlung: ja\n');
    expect(entscheidungenOffen(s)).toBe('E-1 Paket installieren?\nEmpfehlung: ja');
  }));
});

describe('Grenze ehrlich benennen', () => {
  it('Neustart vor der Grenze, schon erreicht, keine Schätzung', async () => {
    const { grenzeSatz } = await import('../../shared/logik.ts');
    const j = 1_800_000_000;
    expect(grenzeSatz({ proStunde: 10, bisGrenzeMin: 346 }, j + 2 * 3600, j)).toBe('wird vor dem Neustart des Fensters nicht erreicht');
    expect(grenzeSatz({ proStunde: 10, bisGrenzeMin: 50 }, j + 2 * 3600, j)).toBe('etwa 50 min, eine Schätzung');
    expect(grenzeSatz({ proStunde: 10, bisGrenzeMin: 130 }, null, j)).toBe('etwa 2 h 10 min, eine Schätzung');
    expect(grenzeSatz({ proStunde: 5, bisGrenzeMin: null }, null, j)).toBe('Grenze schon erreicht');
    expect(grenzeSatz(null, null, j)).toBe('keine Schätzung');
  });
});
