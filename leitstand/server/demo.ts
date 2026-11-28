// Beispieldaten (FM_DEMO=1) für Tests, Bildschirmfotos und Vorführung ohne laufende Teams. Synthetisch.
import type { Konto, Lage, Projekt } from '../shared/typen.ts';

const CLAUDE = [{ id: 'opus', name: 'Opus' }, { id: 'sonnet', name: 'Sonnet' }, { id: 'haiku', name: 'Haiku' }];
const CODEX = [{ id: 'gpt-6.2-sol', name: 'GPT-6.2-Sol' }, { id: 'gpt-6.2-astra', name: 'GPT-6.2-Astra' }, { id: 'gpt-6-luna', name: 'GPT-6-Luna' }];
const AGY = [{ id: 'gemini-3.8-flash-high', name: 'Gemini 3.8 Flash (High)' }, { id: 'gemini-3.8-flash-medium', name: 'Gemini 3.8 Flash (Medium)' },
  { id: 'gemini-3.8-flash-low', name: 'Gemini 3.8 Flash (Low)' }];

export function demoKonten(jetzt = Date.now()): Konto[] {
  const in2h = Math.round(jetzt / 1000) + 2 * 3600 + 600;
  return [
    { id: 'konto2', name: 'Claude Konto 2', kurz: 'K2', anbieter: 'claude', bereit: true, modelle: CLAUDE, fuenfStunden: 34, woche: 61, fuenfReset: in2h, geschaetzt: false },
    { id: 'codex', name: 'Codex', kurz: 'Codex', anbieter: 'codex', bereit: true, modelle: CODEX, fuenfStunden: 12, woche: 28, fuenfReset: null, geschaetzt: true },
    { id: 'konto1', name: 'Claude Konto 1', kurz: 'K1', anbieter: 'claude', bereit: false, grund: 'Gesperrt bis 23.11. – gehört Little Boy/JUB', modelle: CLAUDE, fuenfStunden: null, woche: null, fuenfReset: null, geschaetzt: false },
    { id: 'agy', name: 'Gemini (Antigravity)', kurz: 'Gemini', anbieter: 'gemini', bereit: true, modelle: AGY, fuenfStunden: null, woche: null, fuenfReset: null, geschaetzt: false },
  ];
}

export function demoLage(): Lage {
  const vor = (min: number) => new Date(Date.now() - min * 60000).toISOString();
  return {
    zeit: new Date().toISOString(), herdr: true, demo: true,
    sitzungen: [
      { projekt: 'csv-tool', seit: vor(102), zustand: 'laeuft', fertig: 5, gesamt: 8, team: [
        { name: 'orchestrator', rolle: 'orchestrator', konto: 'konto2', modell: 'opus', zustand: 'arbeitet', was: 'arbeitet an Auftrag E-3: Export als Excel-Datei planen' },
        { name: 'taskmanager', rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet', zustand: 'arbeitet', was: 'arbeitet an Auftrag T-007: an worker-2 vergeben' },
        { name: 'worker-1', rolle: 'worker', konto: 'codex', modell: 'gpt-6.2-sol', zustand: 'arbeitet', was: 'arbeitet an Auftrag T-006: Tests für die Erkennung des Trennzeichens' },
        { name: 'worker-2', rolle: 'worker', konto: 'konto2', modell: 'sonnet', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
        { name: 'pruefer', rolle: 'pruefer', konto: 'konto2', modell: 'opus', zustand: 'arbeitet', was: 'arbeitet an Auftrag T-005: Prüfung der Lieferung von worker-1' },
        { name: 'tester', rolle: 'tester', konto: 'codex', modell: 'gpt-6-luna', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
      ] },
      { projekt: 'fm-probe', seit: vor(24), zustand: 'wartet', fertig: 1, gesamt: 3, team: [
        { name: 'taskmanager', rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
        { name: 'worker-1', rolle: 'worker', konto: 'codex', modell: 'gpt-6.2-sol', zustand: 'arbeitet', was: 'arbeitet an Auftrag T1: Funktion summe mit Tests' },
        { name: 'pruefer', rolle: 'pruefer', konto: 'konto2', modell: 'opus', zustand: 'fragt', was: 'zeigt eine Frage oder Freigabe und wartet auf eine Antwort' },
      ] },
    ],
    fragen: [{ id: 'fm-probe:pruefer', projekt: 'fm-probe', von: 'pruefer', text: 'Prüfer zeigt eine Frage oder Freigabe und wartet. Antworten im Leitstand folgen mit Etappe U3; bis dahin im Terminal antworten.' }],
    konten: demoKonten(),
  };
}

export const DEMO_PROJEKTE: Projekt[] = [
  { name: 'csv-tool', zustand: 'läuft gerade' }, { name: 'fm-probe', zustand: 'läuft gerade' },
  { name: 'wetter-app', zustand: 'zuletzt am 18.11.' }, { name: 'rezepte', zustand: 'zuletzt am 16.11.' },
];
