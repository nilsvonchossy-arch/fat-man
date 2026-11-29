// Lücken aus dem Hackathon (29.11.2026): geltende Kontingentgrenze je Projekt, Rollen „nicht erreichbar“ und
// „Kontingent erschöpft“ aus der Brücke, neue Protokollereignisse. Reine Logik und Datenquellen mit echtem Dateisystem.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ereignisAus, GRENZE_STANDARD, grenzeAusRegeln, grenzeFuerKonto, grenzeSatz5, regelName } from '../../shared/logik.ts';
import { DEMO_CLAUDE_CSV, demoLage } from '../../server/demo.ts';
import { konten, projektGrenze, sitzungAus, wasPassiert, zustandAus } from '../../server/quellen.ts';
import type { Grenze, Mitglied } from '../../shared/typen.ts';

const VORLAGE = (regeln: string) => `# p – Einstieg für Claude-Sitzungen\n\nRegelstand: Grundregeln der Bibliothek plus projektspezifische Regeln unten.\n\n## Projektspezifische Regeln\n${regeln}\n\n## Prüfprofil (node)\nnpm test\n`;

describe('Geltende Grenze aus der CLAUDE.md', () => {
  it('ohne Projektregel gilt Grundregel 16 mit 70 %', () => {
    expect(GRENZE_STANDARD).toMatchObject({ fuenf: 70, stufe2Fuenf: 85, stufe2Woche: 80, quelle: 'standard', regel: 'Grundregel 16' });
    expect(grenzeAusRegeln(VORLAGE('- (noch keine)'))).toEqual(GRENZE_STANDARD);
    expect(grenzeAusRegeln('')).toEqual(GRENZE_STANDARD);
  });

  it('P-001 als Aufzählung: neuer Wert zählt, „statt 70 %“ nicht', () => {
    const g = grenzeAusRegeln(VORLAGE('- **P-001 Kontingent:** Keine neuen Aufträge ab 90 % im 5-Stunden-Fenster (statt 70 % nach Grundregel 16).'));
    expect(g).toMatchObject({ fuenf: 90, stufe2Fuenf: 85, stufe2Woche: 80, quelle: 'projektregel', regel: 'P-001' });
    expect(g.text).toBe('P-001 Kontingent: Keine neuen Aufträge ab 90 % im 5-Stunden-Fenster (statt 70 % nach Grundregel 16).');
    expect(regelName(g)).toBe('Projektregel P-001');
    expect(grenzeSatz5(g)).toBe('Keine neuen Aufträge ab 90 % im 5-h-Fenster, Stufe 2 ab 85 % im 5-h-Fenster oder 80 % der Woche (Projektregel P-001).');
  });

  it('Formulierung wie Grundregel 16: Stufe 2 und Woche landen im richtigen Feld', () => {
    const g = grenzeAusRegeln(VORLAGE('- P-001: Über 85 % im 5-Stunden-Fenster keine neuen Aufträge; über 95 % im 5-Stunden-Fenster oder über 90 % im Wochenfenster gilt Stufe 2.'));
    expect(g).toMatchObject({ fuenf: 85, stufe2Fuenf: 95, stufe2Woche: 90, regel: 'P-001' });
    const h = grenzeAusRegeln(VORLAGE('- P002: Keine neuen Aufträge ab 75 % im 5-h-Fenster, Stufe 2 ab 90 % (5 h) oder 85 % der Woche.'));
    expect(h).toMatchObject({ fuenf: 75, stufe2Fuenf: 90, stufe2Woche: 85, regel: 'P002' });
    expect(grenzeAusRegeln('P-003: Regel 16 gilt mit 80 % statt 70 %.')).toMatchObject({ fuenf: 80, regel: 'P-003' });
  });

  it('Überschrift mit Kennung, nummerierte Regel im Abschnitt, Unterpunkte', () => {
    expect(grenzeAusRegeln('# p\n\n### P-001 Kontingent\nKeine neuen Aufträge ab 60 % im 5-h-Fenster.\n\n## Anderes\nGrenze 99 %')).toMatchObject({ fuenf: 60, regel: 'P-001' });
    expect(grenzeAusRegeln(VORLAGE('1. Tests immer grün.\n3a. Kontingent: neue Aufträge nur bis 65 %.'))).toMatchObject({ fuenf: 65, regel: 'Projektregel 3a' });
    expect(regelName(grenzeAusRegeln(VORLAGE('3a. Kontingent: neue Aufträge nur bis 65 %.')))).toBe('Projektregel 3a');
    expect(grenzeAusRegeln(VORLAGE('- **P-001 Kontingent**\n  - keine neuen Aufträge ab 88 %\n- P-002 Tests: Abdeckung 95 %'))).toMatchObject({ fuenf: 88, regel: 'P-001' });
  });

  it('kein Fehlgriff: fremde Prozentwerte, Prioritäten, Codeblöcke, Kommentare, Text außerhalb der Regeln', () => {
    expect(grenzeAusRegeln(VORLAGE('- **P-002 Tests:** Jede Lieferung mit Tests, Abdeckung mindestens 90 %.'))).toEqual(GRENZE_STANDARD);
    // „P1“ ist keine Regelkennung (oft eine Priorität); außerhalb des Regelabschnitts zählt die Zeile nicht, darin schon
    expect(grenzeAusRegeln('- P1: Kontingent sparen, höchstens 95 %.')).toEqual(GRENZE_STANDARD);
    expect(grenzeAusRegeln(VORLAGE('- P1: Kontingent sparen, höchstens 95 %.'))).toMatchObject({ fuenf: 95, regel: 'Projektregel' });
    expect(grenzeAusRegeln(VORLAGE('```\nP-001: Grenze 95 % im 5-h-Fenster\n```\n<!-- P-001: Grenze 96 % im 5-h-Fenster -->\n<!--\nP-001: Grenze 97 %\n-->'))).toEqual(GRENZE_STANDARD);
    expect(grenzeAusRegeln('# p\nÜber 70 % im 5-Stunden-Fenster keine neuen Aufträge (Grundregel 16, zitiert).')).toEqual(GRENZE_STANDARD);
    expect(grenzeAusRegeln(VORLAGE('- P-004: Ab 70 % Kontextfüllung Übergabe schreiben.'))).toEqual(GRENZE_STANDARD);
  });

  it('mehrere Regeln: erste Angabe je Feld gilt, beide Kennungen genannt', () => {
    const g = grenzeAusRegeln(VORLAGE('- P-001: Keine neuen Aufträge ab 80 % im 5-h-Fenster.\n- P-005: Stufe 2 ab 90 % der Woche.\n- P-006: Keine neuen Aufträge ab 50 %.'));
    expect(g).toMatchObject({ fuenf: 80, stufe2Woche: 90, stufe2Fuenf: 85, regel: 'P-001, P-005' });
  });

  it('Beispiel-CLAUDE.md des Vorführmodus', () => {
    expect(grenzeAusRegeln(DEMO_CLAUDE_CSV)).toMatchObject({ fuenf: 80, regel: 'P-001', quelle: 'projektregel' });
  });
});

describe('Grenze je Konto über mehrere Projekte', () => {
  const p80: Grenze = { ...GRENZE_STANDARD, fuenf: 80, quelle: 'projektregel', regel: 'P-001' };
  const rolle = (konto: Mitglied['konto']): Mitglied => ({ name: 'w', rolle: 'worker', konto, modell: null, zustand: 'wartet', was: '' });
  it('strengste Grenze der Projekte, in denen das Konto arbeitet', () => {
    const s = [{ projekt: 'a', team: [rolle('konto2'), rolle('agy')], grenze: p80 }, { projekt: 'b', team: [rolle('konto2')], grenze: GRENZE_STANDARD }];
    expect(grenzeFuerKonto('konto2', s)).toMatchObject({ wert: 70, quelle: 'Grundregel 16 für b; a: 80 % (Projektregel P-001)' });
    expect(grenzeFuerKonto('agy', s)).toMatchObject({ wert: 80, quelle: 'Projektregel P-001 für a' });
    expect(grenzeFuerKonto('codex', s).wert).toBe(70); // Konto in keinem Projekt: alle laufenden Projekte
    expect(grenzeFuerKonto('codex', [{ projekt: 'a', team: [rolle('konto2')], grenze: p80 }]).wert).toBe(80);
  });
  it('ohne Sitzungen oder ohne Grenze vom Server: Standard', () => {
    expect(grenzeFuerKonto('konto2', [])).toMatchObject({ wert: 70, quelle: 'Grundregel 16, kein laufendes Projekt' });
    expect(grenzeFuerKonto('konto2', [{ projekt: 'alt', team: [rolle('konto2')] }])).toMatchObject({ wert: 70, quelle: 'Grundregel 16 für alt' });
  });
  it('Vorführdaten: Konto 2 arbeitet in beiden Projekten, also 70 %', () => {
    expect(grenzeFuerKonto('konto2', demoLage().sitzungen).wert).toBe(70);
  });
});

describe('Rollenzustände aus der Brücke', () => {
  it('nicht erreichbar und Kontingent erschöpft werden nicht zu „wartet“', () => {
    expect(zustandAus('nicht-erreichbar')).toBe('unerreichbar');
    expect(zustandAus('kontingent')).toBe('kontingent');
    expect(wasPassiert('unerreichbar', null, undefined, 'Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds'))
      .toBe('ist nicht erreichbar: Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds');
    expect(wasPassiert('unerreichbar', null, undefined)).toBe('ist nicht erreichbar: die Eingabe kommt nicht an');
    expect(wasPassiert('kontingent', 'T-1', 'x', 'Kontingent von Gemini (Antigravity) erschöpft')).toBe('kann nicht arbeiten: Kontingent von Gemini (Antigravity) erschöpft');
  });
});

describe('Protokoll: blockierte Aufträge und erschöpfte Kontingente', () => {
  const z = '2026-11-29T18:00:00+0100';
  const t = Date.UTC(2026, 10, 29, 17, 0, 0) / 1000;
  it('auftrag_blockiert ist ein Problem, nicht „abgeschlossen“', () => {
    expect(ereignisAus('p', { zeit: z, art: 'auftrag_blockiert', an: 'worker-2', task_id: 'T-1', grund: 'kontingent_erschoepft', status: 'blockiert' }))
      .toMatchObject({ art: 'problem', text: 'Auftrag T-1 für worker-2 blockiert: Kontingent erschöpft, nichts fertig', wer: 'worker-2', task: 'T-1' });
    expect(ereignisAus('p', { zeit: z, art: 'auftrag_blockiert', an: 'worker-3', task_id: 'T-2', grund: 'ziel_nicht_erreichbar' }))
      .toMatchObject({ art: 'problem', text: 'Auftrag T-2 nicht zugestellt: worker-3 ist nicht erreichbar' });
  });
  it('kontingent_erschoepft nennt Konto und Reset, Zustände sind Probleme', () => {
    expect(ereignisAus('p', { zeit: z, art: 'kontingent_erschoepft', name: 'worker-2', konto: 'agy', reset: t + 167 * 3600 })?.text)
      .toBe('Kontingent von Gemini (Antigravity) erschöpft (gemeldet von worker-2), wieder frei in etwa 167 h');
    expect(ereignisAus('p', { zeit: z, art: 'kontingent_erschoepft', name: 'worker-2', konto: 'agy', reset: null })?.text)
      .toBe('Kontingent von Gemini (Antigravity) erschöpft (gemeldet von worker-2)');
    expect(ereignisAus('p', { zeit: z, art: 'zustand', name: 'worker-3', status: 'nicht-erreichbar' })).toMatchObject({ art: 'problem', text: 'worker-3 ist nicht erreichbar, Aufträge kommen nicht an' });
    expect(ereignisAus('p', { zeit: z, art: 'zustand', name: 'worker-2', status: 'kontingent' })?.art).toBe('problem');
  });
});

describe('Datenquellen mit echtem Projekt- und Steuerordner', () => {
  const mitOrdner = (f: (u: { heim: string; projekte: string; sitzung: string }, steuer: string, repo: string) => void | Promise<void>) => async () => {
    const heim = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-luecken-'));
    const u = { heim, projekte: path.join(heim, 'projekte'), sitzung: 'fatman' };
    const repo = path.join(u.projekte, 'hackathon');
    const steuer = `${repo}-control`;
    fs.mkdirSync(path.join(steuer, 'bruecke'), { recursive: true });
    fs.mkdirSync(repo, { recursive: true });
    try { await f(u, steuer, repo); } finally { fs.rmSync(heim, { recursive: true, force: true }); }
  };

  it('projektGrenze liest die CLAUDE.md des Projekts, sonst Standard', mitOrdner((u, _s, repo) => {
    expect(projektGrenze(u, 'hackathon')).toEqual(GRENZE_STANDARD);
    fs.writeFileSync(path.join(repo, 'CLAUDE.md'), VORLAGE('- **P-001 Kontingent:** Keine neuen Aufträge ab 90 % im 5-h-Fenster.'));
    expect(projektGrenze(u, 'hackathon')).toMatchObject({ fuenf: 90, regel: 'P-001' });
    expect(projektGrenze(u, '../hackathon')).toEqual(GRENZE_STANDARD);
    fs.mkdirSync(path.join(u.projekte, 'jub-trainer'));
    fs.writeFileSync(path.join(u.projekte, 'jub-trainer', 'CLAUDE.md'), VORLAGE('- P-001: Kontingent 99 %'));
    expect(projektGrenze(u, 'jub-trainer')).toEqual(GRENZE_STANDARD);
  }));

  it('Sitzung: Codex im „Agent command center“ ist nicht erreichbar, mit Hinweis und Eintrag unter „Wartet auf dich“', mitOrdner((u, s, repo) => {
    fs.writeFileSync(path.join(s, 'bruecke', 'team.json'), JSON.stringify({ projekt: 'hackathon', mitglieder: {
      taskmanager: { rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet', pane_id: 'w2:p1' },
      'worker-2': { rolle: 'developer', konto: 'agy', modell: 'gemini-3.8-flash-high', pane_id: 'w2:p3' },
      'worker-3': { rolle: 'developer', konto: 'codex', modell: 'gpt-6.2-sol', pane_id: 'w2:p4' },
    } }));
    fs.writeFileSync(path.join(s, 'bruecke', 'status.json'), JSON.stringify({ mitglieder: {
      taskmanager: { status: 'idle' },
      'worker-2': { status: 'kontingent', grund: 'Kontingent von Gemini (Antigravity) erschöpft', hinweis: 'Neue Aufträge an Rollen auf einem anderen Konto geben (Regel 16).', reset: 1_900_000_000 },
      'worker-3': { status: 'nicht-erreichbar', grund: 'Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds', hinweis: 'Nils: … verlassen (meist mit Esc) …' },
    } }));
    fs.writeFileSync(path.join(repo, 'CLAUDE.md'), VORLAGE('- P-001: Keine neuen Aufträge ab 90 % im 5-h-Fenster.'));
    // herdr meldet beide als idle: der Zustand der Brücke gewinnt
    const herdr = new Map<string | undefined, { agent_status: string }>([['w2:p3', { agent_status: 'idle' }], ['w2:p4', { agent_status: 'idle' }]]);
    const { sitzung, fragen } = sitzungAus(u, 'hackathon', herdr);
    const w3 = sitzung.team.find((m) => m.name === 'worker-3')!;
    expect(w3).toMatchObject({ zustand: 'unerreichbar', was: 'ist nicht erreichbar: Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds', hinweis: '… verlassen (meist mit Esc) …' });
    const w2 = sitzung.team.find((m) => m.name === 'worker-2')!;
    expect(w2).toMatchObject({ zustand: 'kontingent', was: 'kann nicht arbeiten: Kontingent von Gemini (Antigravity) erschöpft' });
    expect(sitzung.team.find((m) => m.name === 'taskmanager')).not.toHaveProperty('hinweis');
    expect(sitzung.zustand).toBe('wartet');
    expect(fragen).toEqual([expect.objectContaining({ von: 'worker-3', art: 'unerreichbar', text: expect.stringContaining('worker-3 ist nicht erreichbar: Codex zeigt') })]);
    expect(sitzung.grenze).toMatchObject({ fuenf: 90, regel: 'P-001' });
  }));

  it('Kontingent von Antigravity aus verbrauch/agy (Brücke, quelle bildschirm) erscheint am Konto', mitOrdner(async (u, s) => {
    const reset = Math.round(Date.now() / 1000) + 167 * 3600;
    fs.mkdirSync(path.join(s, 'verbrauch', 'agy'), { recursive: true });
    fs.writeFileSync(path.join(s, 'verbrauch', 'agy', 'aktuell.json'), JSON.stringify({ zeit: '2026-11-29T18:00:00+0100', konto: 'agy', quelle: 'bildschirm',
      fuenf_stunden_prozent: 100, fuenf_stunden_reset: reset, woche_prozent: 100, woche_reset: reset }));
    const agy = (await konten(u)).find((k) => k.id === 'agy')!;
    expect(agy).toMatchObject({ fuenfStunden: 100, woche: 100, fuenfReset: reset });
  }));
});
