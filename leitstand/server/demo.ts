// Beispieldaten (FM_DEMO=1) für Tests, Bildschirmfotos und Vorführung ohne laufende Teams. Synthetisch.
import { brettAus, ereignisAus, GRENZE_STANDARD, grenzeAusRegeln } from '../shared/logik.ts';
import type { Brett, Ereignis, Konto, KontoVerlauf, Lage, Projekt, Rueckgabe, VerlaufPunkt } from '../shared/typen.ts';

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

/** CLAUDE.md von csv-tool (Beispiel): Projektregel P-001 hebt die Kontingentgrenze an. fm-probe hat keine eigene Regel. */
export const DEMO_CLAUDE_CSV = `# csv-tool – Einstieg für Claude-Sitzungen

## Projektspezifische Regeln
- **P-001 Kontingent:** Keine neuen Aufträge ab 80 % im 5-Stunden-Fenster (statt 70 % nach Grundregel 16).
- **P-002 Tests:** Jede Lieferung mit Tests, Abdeckung mindestens 90 %.

## Prüfprofil (node)
npm test
`;
const UNERREICHBAR_HINWEIS = 'Im herdr-Fenster der Rolle die Codex-Ansicht „Agent command center“ verlassen (meist mit Esc), bis unten wieder das Eingabefeld steht. Danach den Auftrag erneut senden.';

export function demoLage(): Lage {
  const vor = (min: number) => new Date(Date.now() - min * 60000).toISOString();
  return {
    zeit: new Date().toISOString(), herdr: true, demo: true,
    sitzungen: [
      { projekt: 'csv-tool', seit: vor(102), zustand: 'laeuft', fertig: 5, gesamt: 8, grenze: grenzeAusRegeln(DEMO_CLAUDE_CSV), team: [
        { name: 'orchestrator', rolle: 'orchestrator', konto: 'konto2', modell: 'opus', zustand: 'arbeitet', was: 'arbeitet an Auftrag E-3: Export als Excel-Datei planen' },
        { name: 'taskmanager', rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet', zustand: 'arbeitet', was: 'arbeitet an Auftrag T-007: an worker-2 vergeben' },
        { name: 'worker-1', rolle: 'worker', konto: 'codex', modell: 'gpt-6.2-sol', zustand: 'arbeitet', was: 'arbeitet an Auftrag T-006: Tests für die Erkennung des Trennzeichens' },
        { name: 'worker-2', rolle: 'worker', konto: 'konto2', modell: 'sonnet', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
        { name: 'pruefer', rolle: 'pruefer', konto: 'konto2', modell: 'opus', zustand: 'arbeitet', was: 'arbeitet an Auftrag T-005: Prüfung der Lieferung von worker-1' },
        { name: 'tester', rolle: 'tester', konto: 'codex', modell: 'gpt-6-luna', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
      ] },
      { projekt: 'fm-probe', seit: vor(24), zustand: 'wartet', fertig: 1, gesamt: 3, grenze: { ...GRENZE_STANDARD }, team: [
        { name: 'taskmanager', rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
        { name: 'worker-1', rolle: 'worker', konto: 'codex', modell: 'gpt-6.2-sol', zustand: 'arbeitet', was: 'arbeitet an Auftrag T1: Funktion summe mit Tests' },
        { name: 'worker-2', rolle: 'worker', konto: 'codex', modell: 'gpt-6.2-sol', zustand: 'unerreichbar', was: 'ist nicht erreichbar: Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds', hinweis: UNERREICHBAR_HINWEIS },
        { name: 'pruefer', rolle: 'pruefer', konto: 'konto2', modell: 'opus', zustand: 'fragt', was: 'zeigt eine Frage oder Freigabe und wartet auf eine Antwort' },
      ] },
    ],
    fragen: [
      { id: 'fm-probe:worker-2', projekt: 'fm-probe', von: 'worker-2', art: 'unerreichbar', text: `worker-2 ist nicht erreichbar: Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds. ${UNERREICHBAR_HINWEIS}` },
      { id: 'fm-probe:pruefer', projekt: 'fm-probe', von: 'pruefer', text: 'Prüfer zeigt eine Frage oder Freigabe und wartet. Antworten im Leitstand folgen mit Etappe U3; bis dahin im Terminal antworten.' },
    ],
    konten: demoKonten(),
  };
}

/* ---------- Ausbau AP10: Beispieldaten für Brett, Rückgaben, Verlauf, Protokoll, Pause (synthetisch) ---------- */

const demoPause = new Set<string>();
const demoPauseZeit = new Map<string, string>();
export function demoPauseSetzen(projekt: string, an: boolean): { ok: boolean; fehler?: string } {
  if (!['csv-tool', 'fm-probe'].includes(projekt)) return { ok: false, fehler: 'Für dieses Projekt läuft kein Team mit Brücke.' };
  if (an) demoPause.add(projekt); else demoPause.delete(projekt);
  return { ok: true };
}
/** Lagebild mit Pausen und offener Entscheidung (Vorführmodus). */
export function demoLageVoll(): Lage {
  const l = demoLage();
  for (const s of l.sitzungen) {
    s.pausiert = demoPause.has(s.projekt);
    if (!s.pausiert) demoPauseZeit.delete(s.projekt);
    else if (!demoPauseZeit.has(s.projekt)) demoPauseZeit.set(s.projekt, new Date().toISOString());
    s.pauseSeit = demoPauseZeit.get(s.projekt) ?? null;
    if (s.pausiert && s.zustand === 'laeuft') s.zustand = 'pausiert';
  }
  l.fragen.push({ id: 'fm-probe:entscheidungen', projekt: 'fm-probe', von: 'taskmanager', text: 'Offene Entscheidung für dich im Steuerordner. Bis zu deiner Antwort gilt die sichere Voreinstellung.',
    entscheidungen: 'E-003 Paket „vitest“ für die Tests installieren?\nOptionen: ja oder nein (dann node:test)\nEmpfehlung: ja, Tests laufen schneller und lesbarer.\nFrist: heute 20:00\nVoreinstellung ohne Antwort: node:test' });
  return l;
}

type T = { task_id: string; titel: string; status: string; an?: string; commit?: string };
const BRETT: Record<string, T[]> = {
  'csv-tool': [
    { task_id: 'T-001', titel: 'CSV einlesen mit Kopfzeile', status: 'abgenommen', an: 'worker-1', commit: '3f9c2a1b7d40' },
    { task_id: 'T-002', titel: 'Trennzeichen automatisch erkennen', status: 'abgenommen', an: 'worker-2', commit: 'a17e09c4d2f1' },
    { task_id: 'T-003', titel: 'Fehlerhafte Zeilen melden statt abbrechen', status: 'abgenommen', an: 'worker-1', commit: '0c4be8812f3a' },
    { task_id: 'T-004', titel: 'Ausgabe als JSON', status: 'integriert', an: 'worker-2', commit: '9be5d0e6a7c2' },
    { task_id: 'T-005', titel: 'Kodierung UTF-8 und Latin-1 erkennen', status: 'in prüfung', an: 'pruefer', commit: '51d2c6fa0b98' },
    { task_id: 'T-006', titel: 'Tests für die Erkennung des Trennzeichens', status: 'in arbeit', an: 'worker-1' },
    { task_id: 'T-007', titel: 'Kommandozeile: --ausgabe und --trenner', status: 'vergeben', an: 'worker-2' },
    { task_id: 'T-008', titel: 'Export als Excel-Datei', status: 'offen' },
    { task_id: 'E-3', titel: 'Excel-Export planen (Bibliothek wählen)', status: 'wartet auf Nils (Stufe 2)', an: 'orchestrator' },
  ],
  'fm-probe': [
    { task_id: 'T1', titel: 'Funktion summe mit Tests', status: 'in arbeit', an: 'worker-1' },
    { task_id: 'T2', titel: 'Prüfung der Lieferung', status: 'offen', an: 'pruefer' },
    { task_id: 'T0', titel: 'Projekt anlegen und Handshake', status: 'fertig', an: 'taskmanager', commit: 'e1f20c9a33b5' },
  ],
};
export function demoBrett(projekt: string): Brett | null {
  if (!BRETT[projekt]) return null;
  const rueck = new Set(projekt === 'csv-tool' ? ['T-001', 'T-002', 'T-003', 'T-004', 'T-005'] : ['T0']);
  return { projekt, stand: new Date(Date.now() - 4 * 60000).toISOString(), auftraege: brettAus({ tasks: BRETT[projekt] }, rueck) };
}
export function demoRueckgabe(projekt: string, id: string): Rueckgabe | null {
  const a = demoBrett(projekt)?.auftraege.find((x) => x.id === id && x.rueckgabe);
  if (!a) return null;
  return { projekt, id, gekuerzt: false, stand: new Date(Date.now() - 30 * 60000).toISOString(), text:
    `# Rückgabe ${id}: ${a.titel}\n\nStatus: geliefert\nCommit: ${a.commit ?? '–'}\n\n## Was ist erledigt\n- Funktion umgesetzt und dokumentiert\n- 6 neue Tests, alle grün (npm test)\n\n## Nachweise\n- npm test: 24 bestanden, 0 fehlgeschlagen\n- Typprüfung ohne Fehler\n\n## Offen\n- nichts\n` };
}
/** Verlauf: 5-h-Fenster steigt seit 3 h gleichmäßig, Woche langsam. Codex ohne Fenster-Reset. */
export function demoVerlauf(tage: number): KontoVerlauf[] {
  const jetzt = Math.round(Date.now() / 1000);
  const punkte = (start: number, proH: number, woche0: number, wocheProH: number, schritteMin: number) => {
    const out: VerlaufPunkt[] = [];
    const span = Math.min(tage * 24, 30) * 3600;
    for (let t = jetzt - span; t <= jetzt; t += schritteMin * 60) {
      const h = (t - (jetzt - 3 * 3600)) / 3600;
      out.push({ t, fuenf: h < 0 ? null : Math.round(Math.min(100, start + proH * h) * 10) / 10, woche: Math.round(Math.min(100, woche0 + wocheProH * ((t - (jetzt - span)) / 3600)) * 10) / 10 });
    }
    return out;
  };
  const k = demoKonten();
  return [
    { konto: 'konto2', name: 'Claude Konto 2', punkte: punkte(4, 10, 52, 0.3, 10), fuenfReset: k[0].fuenfReset, wocheReset: jetzt + 3 * 86400 },
    { konto: 'codex', name: 'Codex', punkte: punkte(2, 3.3, 22, 0.2, 20), fuenfReset: null, wocheReset: null },
  ];
}
export function demoProtokoll(projekt: string | null): Ereignis[] {
  const jetzt = Date.now();
  const z = (min: number) => new Date(jetzt - min * 60000).toISOString();
  const roh: [string, Record<string, unknown>][] = [
    ['csv-tool', { zeit: z(2), art: 'zustand', name: 'worker-1', status: 'working', vorher: 'idle' }],
    ['csv-tool', { zeit: z(3), art: 'anfrage_angenommen', an: 'worker-1', task_id: 'T-006' }],
    ['fm-probe', { zeit: z(4), art: 'auftrag_blockiert', an: 'worker-2', task_id: 'T2', status: 'nicht-erreichbar', grund: 'ziel_nicht_erreichbar', zugestellt: false }],
    ['fm-probe', { zeit: z(5), art: 'zustand', name: 'worker-2', status: 'nicht-erreichbar', vorher: 'idle', grund: 'Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds' }],
    ['fm-probe', { zeit: z(6), art: 'zustand', name: 'pruefer', status: 'blocked', vorher: 'working' }],
    ['csv-tool', { zeit: z(9), art: 'commit', name: 'worker-2', commit: '51d2c6fa0b98' }],
    ['csv-tool', { zeit: z(11), art: 'rueckgabe', name: 'worker-2', task_id: 'T-005' }],
    ['csv-tool', { zeit: z(11), art: 'auftrag_fertig', an: 'worker-2', task_id: 'T-005', status: 'idle', rueckgabe: true }],
    ['fm-probe', { zeit: z(18), art: 'anfrage_angenommen', an: 'worker-1', task_id: 'T1' }],
    ['csv-tool', { zeit: z(41), art: 'commit_fehler', name: 'worker-1', grund: 'nichts zu committen' }],
    ['csv-tool', { zeit: z(55), art: 'auftrag_fertig', an: 'worker-1', task_id: 'T-004', status: 'idle', rueckgabe: true }],
    ['csv-tool', { zeit: z(70), art: 'anfrage_abgelehnt', grund: "unbekanntes Ziel 'worker-3' (Team: orchestrator, taskmanager, worker-1, worker-2, pruefer, tester)" }],
    ['csv-tool', { zeit: z(101), art: 'name_gesetzt', name: 'taskmanager', pane: 'w1:p1' }],
  ];
  return roh.filter(([p]) => !projekt || p === projekt).map(([p, e]) => ereignisAus(p, e)).filter((e): e is Ereignis => !!e);
}

export const DEMO_PROJEKTE: Projekt[] = [
  { name: 'csv-tool', zustand: 'läuft gerade' }, { name: 'fm-probe', zustand: 'läuft gerade' },
  { name: 'wetter-app', zustand: 'zuletzt am 18.11.' }, { name: 'rezepte', zustand: 'zuletzt am 16.11.' },
];
