import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ampel, instanzen, kurzLage, konto1Gesperrt, planZuArgs, pruefHinweis, pruefePlan, schaetzung, verbrauchProStunde, verbrauchUnbekannt, VORLAGEN, vorschlagZuordnung } from '../../shared/logik.ts';
import type { Konto, Plan, Sitzung } from '../../shared/typen.ts';
import { demoKonten } from '../../server/demo.ts';
import { abgelaufenEntfernen, agyAngemeldet, agyModelleAus, geminiAngemeldet, geminiModelleAus, wasPassiert, zustandAus } from '../../server/quellen.ts';

const konten: Konto[] = demoKonten(0);
const aus = (ids: string[]) => konten.map((k) => (ids.includes(k.id) ? { ...k, bereit: false, grund: 'Nicht angemeldet' } : k));
const nurClaude: Konto[] = aus(['codex', 'agy']);
const claudeUndGemini: Konto[] = aus(['codex']);

function plan(teil: Partial<Plan> = {}): Plan {
  const rollen = teil.rollen || VORLAGEN[1].rollen;
  return { projekt: 'csv-tool', neu: false, art: 'node', vorlage: 'standard', rollen, zuordnung: vorschlagZuordnung(rollen, konten), grenze5: 90, grenzeWoche: 85, telegram: true, ...teil };
}
const sitzung = (projekt: string, zustand: Sitzung['zustand']): Sitzung => ({ projekt, seit: null, zustand, fertig: 0, gesamt: 0, team: [] });

describe('Vorlagen und Instanzen', () => {
  it('Klein = Taskmanager, 1 Worker, Prüfer (B.9)', () => {
    expect(instanzen(VORLAGEN[0].rollen).map((i) => i.key)).toEqual(['taskmanager', 'worker-1', 'pruefer']);
  });
  it('Standard = Orchestrator, Taskmanager, 2 Worker, Prüfer, Tester', () => {
    expect(instanzen(VORLAGEN[1].rollen).map((i) => i.key)).toEqual(['orchestrator', 'taskmanager', 'worker-1', 'worker-2', 'pruefer', 'tester']);
  });
  it('Groß hat 3–4 Worker', () => {
    expect(VORLAGEN[2].rollen.worker).toBeGreaterThanOrEqual(3);
    expect(VORLAGEN[2].rollen.worker).toBeLessThanOrEqual(4);
  });
});

describe('Vorschlag Anbieter/Modell', () => {
  it('mischt Anbieter: worker-1 Codex, Prüfer Claude Opus', () => {
    const z = vorschlagZuordnung(VORLAGEN[1].rollen, konten);
    expect(z['worker-1'].konto).toBe('codex');
    expect(z['worker-2'].konto).toBe('konto2');
    expect(z.pruefer).toEqual({ konto: 'konto2', modell: 'opus' });
    expect(pruefHinweis({ rollen: VORLAGEN[1].rollen, zuordnung: z })).toBeNull();
  });
  it('nimmt nie ein gesperrtes Konto (Konto 1 bis 23.11.)', () => {
    const z = vorschlagZuordnung(VORLAGEN[2].rollen, konten);
    expect(Object.values(z).some((x) => x.konto === 'konto1' || x.konto === 'agy')).toBe(false);
  });
  it('ohne Codex alles auf Konto 2 und Hinweis auf gleichen Anbieter', () => {
    const z = vorschlagZuordnung(VORLAGEN[0].rollen, nurClaude);
    expect(Object.values(z).every((x) => x.konto === 'konto2')).toBe(true);
    expect(pruefHinweis({ rollen: VORLAGEN[0].rollen, zuordnung: z })).toMatch(/selben Anbieter/);
  });
});

describe('Schätzung', () => {
  it('summiert je Konto', () => {
    const p = plan();
    const je = schaetzung(p);
    // K2: orch opus 9 + tm sonnet 4 + worker-2 sonnet 4 + prüfer opus 9 = 26; Codex: worker-1 5 + tester 5 (erstes Modell) = 10
    expect(je.konto2).toBe(26);
    expect(je.codex).toBe(10);
  });
});

describe('Plan prüfen und in Startargumente übersetzen', () => {
  it('gültiger Standardplan hat keine Fehler', () => {
    expect(pruefePlan(plan(), konten)).toEqual([]);
  });
  it('lehnt gesperrtes Konto, fremdes Modell und falschen Namen ab', () => {
    const p = plan({ projekt: 'Mein Projekt' });
    p.zuordnung.taskmanager = { konto: 'konto1', modell: 'sonnet' };
    p.zuordnung['worker-1'] = { konto: 'codex', modell: 'gibt-es-nicht' };
    const f = pruefePlan(p, konten).join(' ');
    expect(f).toMatch(/Projektname/);
    expect(f).toMatch(/taskmanager: Claude Konto 1 ist nicht wählbar/);
    expect(f).toMatch(/gibt-es-nicht/);
  });
  it('Klein ohne Orchestrator und ohne Telegram', () => {
    const p = plan({ rollen: VORLAGEN[0].rollen, telegram: false, zuordnung: vorschlagZuordnung(VORLAGEN[0].rollen, konten) });
    const a = planZuArgs(p);
    expect(a).toEqual(['-Projekt', 'csv-tool', '-Worker', '1', '-Terminal', 'herdr', '-Konto', 'konto2', '-Pruefer', '-OhneOrchestrator', '-OhneFunk',
      '-Konten', 'worker-1:codex', '-Modelle', 'taskmanager:sonnet,worker-1:gpt-6.2-sol,pruefer:opus']);
  });
  it('Standard mit Tester, Modelle je Rolle', () => {
    const a = planZuArgs(plan());
    expect(a).toContain('-Tester');
    expect(a).not.toContain('-OhneOrchestrator');
    expect(a[a.indexOf('-Konten') + 1]).toBe('worker-1:codex,tester:codex');
    expect(a[a.indexOf('-Modelle') + 1]).toBe('orchestrator:opus,taskmanager:sonnet,worker-1:gpt-6.2-sol,worker-2:sonnet,pruefer:opus,tester:gpt-6.2-sol');
  });
});

describe('Ampel', () => {
  it('gelb, wenn eine Sitzung wartet', () => {
    const a = ampel({ herdr: true, sitzungen: [sitzung('csv-tool', 'laeuft'), sitzung('fm-probe', 'wartet')] });
    expect(a.farbe).toBe('gelb');
    expect(a.titel).toBe('Eine Sitzung wartet auf dich.');
    expect(a.text).toContain('fm-probe');
    expect(a.text).toContain('csv-tool läuft normal weiter');
  });
  it('rot geht vor gelb', () => {
    expect(ampel({ herdr: true, sitzungen: [sitzung('a', 'wartet'), sitzung('b', 'steht')] }).farbe).toBe('rot');
  });
  it('grün, wenn Teams arbeiten und nichts wartet', () => {
    const arbeitend = { ...sitzung('a', 'laeuft'), team: [{ name: 'worker-1', rolle: 'worker' as const, konto: 'codex' as const, modell: null, zustand: 'arbeitet' as const, was: '' }] };
    expect(ampel({ herdr: true, sitzungen: [arbeitend] })).toMatchObject({ farbe: 'gruen', titel: 'Dein Team arbeitet.' });
    expect(ampel({ herdr: true, sitzungen: [sitzung('a', 'laeuft')] })).toMatchObject({ farbe: 'gruen', titel: 'Dein Team ist bereit.' });
  });
  it('leer ohne Sitzungen', () => {
    expect(ampel({ herdr: false, sitzungen: [] }).farbe).toBe('leer');
  });
});

describe('Kurzlage für den Tray-Starter (AP9)', () => {
  const zeit = '2026-11-28T18:00:00.000Z';
  it('übernimmt die Ampel unverändert', () => {
    const l = { zeit, herdr: true, sitzungen: [sitzung('csv-tool', 'laeuft'), sitzung('fm-probe', 'wartet')] };
    const k = kurzLage(l);
    const a = ampel(l);
    expect(k).toMatchObject({ zeit, farbe: a.farbe, titel: a.titel, text: a.text });
    expect(k.farbe).toBe('gelb');
  });
  it('listet wartende und stehende Projekte getrennt', () => {
    const k = kurzLage({ zeit, herdr: true, sitzungen: [sitzung('a', 'wartet'), sitzung('b', 'steht'), sitzung('c', 'laeuft'), sitzung('d', 'wartet')] });
    expect(k.farbe).toBe('rot');
    expect(k.wartet).toEqual(['a', 'd']);
    expect(k.steht).toEqual(['b']);
    expect(k.sitzungen).toEqual([{ projekt: 'a', zustand: 'wartet' }, { projekt: 'b', zustand: 'steht' }, { projekt: 'c', zustand: 'laeuft' }, { projekt: 'd', zustand: 'wartet' }]);
  });
  it('gibt keine Rollen, Modelle, Konten oder Klartexte der Rollen weiter', () => {
    const geheim = { ...sitzung('a', 'laeuft'), team: [{ name: 'worker-1', rolle: 'worker' as const, konto: 'codex' as const, modell: 'gpt-6.2-sol', zustand: 'arbeitet' as const, was: 'schreibt an geheim.txt' }] };
    const text = JSON.stringify(kurzLage({ zeit, herdr: true, sitzungen: [geheim] }));
    for (const wort of ['worker-1', 'codex', 'gpt-6.2-sol', 'geheim.txt', 'team']) expect(text).not.toContain(wort);
  });
  it('leer ohne Team, Titel passt in den Tray-Tooltip', () => {
    const k = kurzLage({ zeit, herdr: false, sitzungen: [] });
    expect(k).toMatchObject({ farbe: 'leer', wartet: [], steht: [], sitzungen: [] });
    expect(k.titel.length).toBeLessThanOrEqual(100);
  });
});

describe('Konto 1 und Zustände', () => {
  it('Konto 1 gesperrt bis einschließlich 23.11.2026', () => {
    expect(konto1Gesperrt(new Date('2026-11-23T23:00:00+01:00'))).toBe(true);
    expect(konto1Gesperrt(new Date('2026-11-24T00:00:01+01:00'))).toBe(false);
  });
  it('herdr-Zustände in Klartext; idle ist nicht fertig (R-012)', () => {
    expect(zustandAus('working')).toBe('arbeitet');
    expect(zustandAus('blocked')).toBe('fragt');
    expect(zustandAus('idle')).toBe('wartet');
    expect(zustandAus('kein-agent')).toBe('aus');
    expect(wasPassiert('arbeitet', 'T-5', 'CSV lesen')).toBe('arbeitet an Auftrag T-5: CSV lesen');
    expect(wasPassiert('wartet', null, undefined)).toBe('wartet auf den nächsten Auftrag');
  });
});

describe('Gemini', () => {
  it('ohne Codex wird Gemini der unabhängige Prüfer, sonst bleibt alles bei Claude', () => {
    const z = vorschlagZuordnung(VORLAGEN[0].rollen, claudeUndGemini);
    expect(z.pruefer).toEqual({ konto: 'agy', modell: 'gemini-3.8-flash-high' });
    expect(z.taskmanager.konto).toBe('konto2');
    expect(z['worker-1'].konto).toBe('konto2');
    expect(pruefHinweis({ rollen: VORLAGEN[0].rollen, zuordnung: z })).toBeNull();
  });
  it('mit Codex schlägt Fat Man Gemini nicht von sich aus vor', () => {
    expect(Object.values(vorschlagZuordnung(VORLAGEN[2].rollen, konten)).some((x) => x.konto === 'agy')).toBe(false);
  });
  it('nur Gemini bereit: alle Rollen auf Gemini', () => {
    const z = vorschlagZuordnung(VORLAGEN[0].rollen, aus(['konto2', 'codex']));
    expect(Object.values(z).every((x) => x.konto === 'agy')).toBe(true);
    expect(z['worker-1'].modell).toBe('gemini-3.8-flash-medium');
  });
  it('Verbrauch unbekannt = vorsichtig (mindestens so hoch wie Opus)', () => {
    expect(verbrauchUnbekannt('agy')).toBe(true);
    expect(verbrauchUnbekannt('gemini')).toBe(true);
    expect(verbrauchUnbekannt('codex')).toBe(false);
    expect(verbrauchProStunde('agy', 'claude-opus-4-6-thinking')).toBeGreaterThanOrEqual(verbrauchProStunde('konto2', 'opus'));
    expect(verbrauchProStunde('agy', 'gemini-3.8-flash-medium')).toBeGreaterThan(verbrauchProStunde('konto2', 'sonnet'));
  });
  it('Plan mit Gemini-Prüfer: gültig und in Startargumenten', () => {
    const p = plan({ rollen: VORLAGEN[0].rollen, zuordnung: vorschlagZuordnung(VORLAGEN[0].rollen, claudeUndGemini) });
    expect(pruefePlan(p, claudeUndGemini)).toEqual([]);
    const a = planZuArgs(p);
    expect(a[a.indexOf('-Konten') + 1]).toBe('pruefer:agy');
    expect(a[a.indexOf('-Modelle') + 1]).toContain('pruefer:gemini-3.8-flash-high');
    expect(pruefePlan(p, nurClaude).join(' ')).toContain('pruefer: Gemini (Antigravity) ist nicht wählbar');
  });
  it('Modellliste aus agy models (Tab-getrennt, Vorspann wird ignoriert)', () => {
    const text = 'Fetching available models...\ngemini-3.8-flash-high\tGemini 3.8 Flash (High)\r\n'
      + 'claude-opus-4-6-thinking\tClaude Opus 4.6 (Thinking)\nkaputt; rm -rf /\tBöse\n\ngemini-3.8-flash-high\tdoppelt\n';
    expect(agyModelleAus(text)).toEqual([
      { id: 'gemini-3.8-flash-high', name: 'Gemini 3.8 Flash (High)' },
      { id: 'claude-opus-4-6-thinking', name: 'Claude Opus 4.6 (Thinking)' },
    ]);
    expect(agyModelleAus('error: Eligibility check failed: Forbidden')).toEqual([]);
  });
  it('Antigravity-Anmeldung nur am Vorhandensein der Token-Datei erkannt', () => {
    const heim = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-agy-'));
    try {
      expect(agyAngemeldet(heim)).toBe(false);
      fs.mkdirSync(path.join(heim, '.gemini', 'antigravity-cli'), { recursive: true });
      fs.writeFileSync(path.join(heim, '.gemini', 'antigravity-cli', 'settings.json'), '{}');
      expect(agyAngemeldet(heim)).toBe(false);
      fs.writeFileSync(path.join(heim, '.gemini', 'antigravity-cli', 'antigravity-oauth-token'), 'GEHEIM');
      expect(agyAngemeldet(heim)).toBe(true);
    } finally { fs.rmSync(heim, { recursive: true, force: true }); }
  });
  it('Modellliste aus der Gemini-CLI, auch mit Meldungen drumherum', () => {
    const json = JSON.stringify([
      { modelId: 'auto', id: 'auto', displayName: 'Auto' },
      { modelId: 'gemini-2.5-pro', id: 'gemini-2.5-pro' },
      { modelId: 'gemini-3.1-flash-lite', id: 'gemini-3.1-flash-lite' },
      { id: 'kaputt; rm -rf /' },
    ], null, 2);
    const m = geminiModelleAus(`Hinweis [info]\n${json}\n[WARN] etwas auf stderr]`);
    expect(m.map((x) => x.id)).toEqual(['auto', 'gemini-2.5-pro', 'gemini-3.1-flash-lite']);
    expect(m[0].name).toBe('Auto (Gemini wählt)');
    expect(m[2].name).toBe('Gemini 3.1 Flash Lite');
    expect(geminiModelleAus('Error: not logged in')).toEqual([]);
    expect(geminiModelleAus('[kein json')).toEqual([]);
  });
  it('Anmeldung nur am Vorhandensein der Datei erkannt', () => {
    const heim = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-gemini-'));
    try {
      expect(geminiAngemeldet(heim)).toBe(false);
      fs.mkdirSync(path.join(heim, '.gemini'));
      fs.writeFileSync(path.join(heim, '.gemini', 'settings.json'), '{}');
      expect(geminiAngemeldet(heim)).toBe(false);
      fs.writeFileSync(path.join(heim, '.gemini', 'oauth_creds.json'), 'GEHEIM');
      expect(geminiAngemeldet(heim)).toBe(true);
    } finally { fs.rmSync(heim, { recursive: true, force: true }); }
  });
});

describe('Schutz und Verbrauch', () => {
  it('jub-trainer ist für Fat Man gesperrt (B.2)', () => {
    expect(pruefePlan(plan({ projekt: 'jub-trainer' }), konten).join(' ')).toMatch(/Little Boy/);
    expect(pruefePlan(plan({ projekt: 'jub-trainer-tester', neu: true }), konten).join(' ')).toMatch(/gesperrt/);
  });
  it('abgelaufenes 5-h-Fenster zeigt keinen alten Wert', () => {
    const v = abgelaufenEntfernen({ fuenf: 6, woche: 38, reset: 1000, wocheReset: 5000 }, 2000);
    expect(v.fuenf).toBeNull();
    expect(v.woche).toBe(38);
    expect(abgelaufenEntfernen({ fuenf: 6, woche: 38, reset: 1000, wocheReset: 1500 }, 2000).woche).toBeNull();
  });
});
