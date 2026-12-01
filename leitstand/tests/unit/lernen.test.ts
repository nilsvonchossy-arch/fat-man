// AP11 Lernen: Kalibrierung im Assistenten, Startvorschlag, Vorlagen aus dem Lernen, Protokoll, Datenquellen und der Weg
// Leitstand -> fm-auswertung.py (echter Aufruf mit Beispielprojekt in einem Testordner).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ereignisAus, grenzeAusRegeln, messwert, planAusStartvorschlag, pruefePlan, schaetzung, schaetzungGemessen, startwertProStunde, verbrauchProStunde, vorlagenMitWissen, VORLAGEN, vorschlagZuordnung } from '../../shared/logik.ts';
import { demoKonten, demoLernen, demoLernenAktion } from '../../server/demo.ts';
import { kalibrierungAktiv, lernenAktion, lernenLesen, wissenLesen } from '../../server/lernen.ts';
import type { Kalibrierung, KontoId, Plan, Startvorschlag } from '../../shared/typen.ts';

const KAL: Kalibrierung = { werte: { 'claude|opus': { pro_stunde: 2.4, arbeit_h: 9.6, projekte: 3 }, 'codex|gpt-6-luna': { pro_stunde: 0.4, arbeit_h: 0.3, projekte: 1 } } };

describe('Gemessener Verbrauch statt Startwert', () => {
  it('Messwert ab 0,5 Rollenstunden, sonst Startwert; Gemini bleibt vorsichtig geschätzt', () => {
    expect(startwertProStunde('konto2', 'opus')).toBe(9);
    expect(verbrauchProStunde('konto2', 'opus', KAL)).toBe(2.4);
    expect(verbrauchProStunde('konto1', 'Opus', KAL)).toBe(2.4); // Anbieter, nicht Konto
    expect(verbrauchProStunde('codex', 'gpt-6-luna', KAL)).toBe(2.5); // zu wenig Messzeit
    expect(verbrauchProStunde('konto2', 'opus', null)).toBe(9);
    expect(messwert('agy', 'opus', { werte: { 'gemini|opus': { pro_stunde: 1, arbeit_h: 9, projekte: 2 } } })).toBeNull();
  });
  it('Schätzung des Teams und Kennzeichnung „gemessen“', () => {
    const plan: Pick<Plan, 'rollen' | 'zuordnung'> = { rollen: { orchestrator: 1, taskmanager: 1, worker: 1, pruefer: 0, tester: 0 },
      zuordnung: { orchestrator: { konto: 'konto2', modell: 'opus' }, taskmanager: { konto: 'konto2', modell: 'sonnet' }, 'worker-1': { konto: 'codex', modell: 'gpt-6-luna' } } };
    expect(schaetzung(plan, KAL)).toEqual({ konto2: 2.4 + 4, codex: 2.5 });
    expect(schaetzung(plan)).toEqual({ konto2: 13, codex: 2.5 });
    expect(schaetzungGemessen(plan, 'konto2', KAL)).toBe(true);
    expect(schaetzungGemessen(plan, 'codex', KAL)).toBe(false);
  });
});

describe('Startvorschlag und Vorlagen aus dem Lernen', () => {
  const sv: Startvorschlag = { id: 'csv-tool-20261129-170000', projekt: 'csv-tool', zeit: 'z', status: 'aktiv', begruendung: [],
    rollen: { orchestrator: 1, taskmanager: 1, worker: 2, pruefer: 1, tester: 0 },
    zuordnung: { orchestrator: { konto: 'konto2', modell: 'opus' }, taskmanager: { konto: 'konto2', modell: 'sonnet' }, 'worker-1': { konto: 'codex', modell: 'gpt-6.2-sol' },
      'worker-2': { konto: 'konto1', modell: 'sonnet' }, pruefer: { konto: 'codex', modell: 'gibt-es-nicht' } } };
  it('nur bereite Konten und vorhandene Modelle; Gesperrtes bleibt offen', () => {
    const p = planAusStartvorschlag(sv, demoKonten(0));
    expect(p.rollen).toEqual(sv.rollen);
    expect(p.zuordnung['worker-1']).toEqual({ konto: 'codex', modell: 'gpt-6.2-sol' });
    expect(p.zuordnung.pruefer).toEqual({ konto: 'codex', modell: 'gpt-6.2-sol' }); // unbekanntes Modell -> erstes des Kontos
    expect(p.offen).toEqual(['worker-2']); // Konto 1 im Vorführmodus nicht bereit
    const voll = { ...p.zuordnung, ...vorschlagZuordnung(p.rollen, demoKonten(0)), ...p.zuordnung };
    expect(pruefePlan({ projekt: 'csv-tool', neu: false, art: 'node', vorlage: 'gelernt', rollen: p.rollen, zuordnung: voll, grenze5: 70, grenzeWoche: 80, telegram: false, startvorschlag: sv.id }, demoKonten(0))).toEqual([]);
  });
  it('unsinnige Werte werden begrenzt, kaputte Kennung abgelehnt', () => {
    const p = planAusStartvorschlag({ ...sv, rollen: { orchestrator: 5, taskmanager: 0, worker: 9, pruefer: -1, tester: 1 } }, demoKonten(0));
    expect(p.rollen).toEqual({ orchestrator: 1, taskmanager: 1, worker: 4, pruefer: 0, tester: 1 });
    const fehler = pruefePlan({ projekt: 'csv-tool', neu: false, art: 'node', vorlage: 'x', rollen: VORLAGEN[0].rollen, zuordnung: vorschlagZuordnung(VORLAGEN[0].rollen, demoKonten(0)), grenze5: 70, grenzeWoche: 80, telegram: false, startvorschlag: '../boese' }, demoKonten(0));
    expect(fehler).toContain('Startvorschlag ungültig.');
  });
  it('übernommene Vorlage ersetzt die Standardbesetzung und ist gekennzeichnet', () => {
    const v = vorlagenMitWissen({ standard: { orchestrator: 1, taskmanager: 1, worker: 2, pruefer: 1, tester: 0 } });
    expect(v.find((x) => x.id === 'standard')).toMatchObject({ angepasst: true, rollen: { tester: 0 } });
    expect(v.find((x) => x.id === 'klein')?.angepasst).toBeUndefined();
    expect(vorlagenMitWissen(null)).toEqual(VORLAGEN);
  });
});

describe('Protokoll: Auswertung und Frühwarnung', () => {
  const z = '2026-11-29T18:00:00+0100';
  it('übersetzt die neuen Ereignisse der Brücke', () => {
    expect(ereignisAus('p', { zeit: z, art: 'auswertung', anlass: 'projektende', empfehlungen: 5 })).toMatchObject({ art: 'sonst', text: 'Projekt ausgewertet (Projektende), 5 Empfehlungen' });
    expect(ereignisAus('p', { zeit: z, art: 'fruehwarnung', text: 'worker-2 wartet seit 34 min ohne Auftrag' })).toMatchObject({ art: 'problem', text: 'Frühwarnung an den Taskmanager: worker-2 wartet seit 34 min ohne Auftrag' });
    expect(ereignisAus('p', { zeit: z, art: 'lernen_fehler', grund: 'x' })?.art).toBe('problem');
  });
});

describe('Startwerte: gleiche Fälle wie die Python-Auswertung', () => {
  it('tests/gemeinsam/startwerte.json', () => {
    const datei = path.resolve(import.meta.dirname, '..', '..', '..', 'tests', 'gemeinsam', 'startwerte.json');
    const { faelle } = JSON.parse(fs.readFileSync(datei, 'utf8')) as { faelle: { konto: KontoId; modell: string; wert: number }[] };
    for (const c of faelle) expect({ ...c, ist: startwertProStunde(c.konto, c.modell) }).toEqual({ ...c, ist: c.wert });
  });
});

describe('Grenze: gleiche Fälle wie die Python-Auswertung', () => {
  it('tests/gemeinsam/grenzen-faelle.json', () => {
    const datei = path.resolve(import.meta.dirname, '..', '..', '..', 'tests', 'gemeinsam', 'grenzen-faelle.json');
    const { faelle } = JSON.parse(fs.readFileSync(datei, 'utf8')) as { faelle: { name: string; text: string; fuenf: number; stufe2Fuenf: number; stufe2Woche: number; regel: string }[] };
    expect(faelle.length).toBeGreaterThanOrEqual(8);
    for (const c of faelle) {
      const g = grenzeAusRegeln(c.text);
      expect({ name: c.name, fuenf: g.fuenf, stufe2Fuenf: g.stufe2Fuenf, stufe2Woche: g.stufe2Woche, regel: g.regel }).toEqual({ name: c.name, fuenf: c.fuenf, stufe2Fuenf: c.stufe2Fuenf, stufe2Woche: c.stufe2Woche, regel: c.regel });
    }
  });
});

describe('Vorführmodus Lernen', () => {
  it('liefert Auswertung, Wissen und nimmt Entscheidungen an', () => {
    const l = demoLernen(null)!;
    expect(l.projekte).toEqual(['csv-tool', 'fm-probe']);
    expect(l.auswertung?.empfehlungen.map((e) => e.stufe)).toContain(2);
    expect(demoLernen('jub-trainer')).toBeNull();
    expect(demoLernenAktion({ aktion: 'entscheiden', projekt: 'csv-tool', empfehlung: 'gibt-es-nicht', entscheidung: 'uebernehmen' }).ok).toBe(false);
    expect(demoLernenAktion({ aktion: 'kalibrierung', an: 'ja' }).ok).toBe(false);
  });
});

describe('Datenquellen und Weg zu fm-auswertung.py', () => {
  const mitOrdner = (f: (u: { heim: string; projekte: string; sitzung: string }, zustand: string, steuer: string) => Promise<void> | void) => async () => {
    const heim = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-lernen-'));
    const u = { heim, projekte: path.join(heim, 'projekte'), sitzung: 'fatman' };
    const steuer = path.join(u.projekte, 'kasse-control');
    fs.mkdirSync(path.join(steuer, 'bruecke', 'antworten'), { recursive: true });
    fs.mkdirSync(path.join(u.projekte, 'kasse'), { recursive: true });
    fs.mkdirSync(path.join(u.projekte, 'jub-trainer-control', 'auswertung'), { recursive: true });
    fs.writeFileSync(path.join(u.projekte, 'jub-trainer-control', 'auswertung', 'letzte.json'), '{"id":"jub","zeit":"2099"}');
    try { await f(u, path.join(heim, 'zustand'), steuer); } finally { fs.rmSync(heim, { recursive: true, force: true }); }
  };
  const zeit = (min: number) => new Date(Date.UTC(2026, 10, 29, 12, min)).toISOString();

  it('ohne Auswertung: leere Liste, Wissen leer, Kalibrierung gilt', mitOrdner((u, zustand) => {
    const l = lernenLesen(u, zustand, null)!;
    expect(l).toMatchObject({ projekte: [], auswertung: null, entschieden: {} });
    expect(wissenLesen(zustand)).toMatchObject({ projekte: [], startvorschlag: null, aenderungen: [], muster: [] });
    expect(kalibrierungAktiv(wissenLesen(zustand))).toBe(true);
    expect(lernenLesen(u, zustand, 'jub-trainer')).toBeNull();
    expect(lernenLesen(u, zustand, '../etc')).toBeNull();
  }));

  it('Knopf „auswerten“ ruft fm-auswertung.py auf; Entscheidungen werden geprüft und gespeichert', mitOrdner(async (u, zustand, steuer) => {
    fs.writeFileSync(path.join(steuer, 'bruecke', 'team.json'), JSON.stringify({ projekt: 'kasse', erstellt: zeit(0), mitglieder: {
      taskmanager: { rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet' }, 'worker-1': { rolle: 'developer', konto: 'konto2', modell: 'sonnet' }, // gleicher Anbieter wie worker-2: einer darf wegfallen (Regel 19)
      'worker-2': { rolle: 'developer', konto: 'konto2', modell: 'sonnet' } } }));
    const ev: object[] = [];
    let n = 0;
    for (const [an, task, s, d] of [['worker-1', 'K1', 0, 20], ['worker-1', 'K2', 20, 20], ['worker-1', 'K3', 40, 20], ['worker-2', 'K4', 0, 5], ['worker-2', 'K5', 55, 5]] as const) {
      const id = `A${n++}`;
      fs.writeFileSync(path.join(steuer, 'bruecke', 'antworten', `${id}.json`), JSON.stringify({ id, an, task_id: task, ok: true, rueckgabe: 'x', status: 'idle', zeit_start: zeit(s), zeit_ende: zeit(s + d) }));
      ev.push({ zeit: zeit(s), art: 'zustand', name: an, status: 'working' }, { zeit: zeit(s + d), art: 'zustand', name: an, status: 'idle' }, { zeit: zeit(s + d), art: 'auftrag_fertig', an, task_id: task });
    }
    fs.writeFileSync(path.join(steuer, 'bruecke', 'ereignisse.jsonl'), `${ev.map((e) => JSON.stringify(e)).join('\n')}\n`);
    const r = await lernenAktion(u, zustand, { aktion: 'auswerten', projekt: 'kasse' });
    expect(r.ok, r.fehler).toBe(true);
    const l = lernenLesen(u, zustand, null)!;
    expect(l.projekte).toEqual(['kasse']);
    expect(l.auswertung?.summe.tasks_geliefert).toBe(5);
    expect(l.auswertung?.empfehlungen.map((e) => e.id)).toContain('worker-weniger'); // worker-2 wartete fast die ganze Zeit
    expect(l.wissen.startvorschlag?.rollen.worker).toBe(1);
    expect((await lernenAktion(u, zustand, { aktion: 'entscheiden', projekt: 'kasse', empfehlung: '../x', entscheidung: 'uebernehmen' })).fehler).toBe('Empfehlung ungültig.');
    expect((await lernenAktion(u, zustand, { aktion: 'entscheiden', projekt: 'kasse', empfehlung: 'worker-weniger', entscheidung: 'loeschen' })).ok).toBe(false);
    expect((await lernenAktion(u, zustand, { aktion: 'entscheiden', projekt: 'jub-trainer', empfehlung: 'x', entscheidung: 'verwerfen' })).fehler).toBe('Projekt nicht gefunden.');
    expect((await lernenAktion(u, zustand, { aktion: 'entscheiden', projekt: 'kasse', empfehlung: 'gibt-es-nicht', entscheidung: 'verwerfen' })).fehler).toContain('gibt es in der letzten Auswertung nicht');
    expect((await lernenAktion(u, zustand, { aktion: 'entscheiden', projekt: 'kasse', empfehlung: 'worker-weniger', entscheidung: 'verwerfen' })).ok).toBe(true);
    const nach = lernenLesen(u, zustand, 'kasse')!;
    expect(nach.entschieden).toEqual({ 'worker-weniger': 'verwerfen' });
    expect(nach.wissen.startvorschlag?.verworfen).toEqual(['worker-weniger']);
    expect((await lernenAktion(u, zustand, { aktion: 'kalibrierung', an: false })).ok).toBe(true);
    expect(kalibrierungAktiv(wissenLesen(zustand))).toBe(false);
    expect((await lernenAktion(u, zustand, { aktion: 'zuruecknehmen', aenderung: 'kein/format/x' })).fehler).toBe('Änderung ungültig.');
  }), 30000);
});
