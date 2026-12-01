// Beispieldaten (FM_DEMO=1) für Tests, Bildschirmfotos und Vorführung ohne laufende Teams. Synthetisch.
import { brettAus, ereignisAus, GRENZE_STANDARD, grenzeAusRegeln } from '../shared/logik.ts';
import type { Aenderung, Auswertung, Brett, Ereignis, Konto, KontoVerlauf, Lage, LernenAntwort, Projekt, Rueckgabe, Startvorschlag, VerlaufPunkt, Wissen } from '../shared/typen.ts';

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
      { projekt: 'fm-probe', seit: vor(24), zustand: 'wartet', fertig: 1, gesamt: 3, grenze: { ...GRENZE_STANDARD },
        stillstand: { seit: vor(14), grund: 'worker-2 ist nicht erreichbar; pruefer zeigt einen Dialog', naechster: vor(-16), weckrufe: 1, erinnert: null, offen: 2 }, team: [
        { name: 'taskmanager', rolle: 'taskmanager', konto: 'konto2', modell: 'sonnet', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
        { name: 'worker-1', rolle: 'worker', konto: 'codex', modell: 'gpt-6.2-sol', zustand: 'wartet', was: 'wartet auf den nächsten Auftrag' },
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
    ['csv-tool', { zeit: z(1), art: 'auswertung', anlass: 'meilenstein', id: 'csv-tool-20261129-170000', empfehlungen: 5 }],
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

/* ---------- AP11 Lernen: Beispieldaten (synthetisch, im Speicher veränderbar) ---------- */

function demoAuswertung(projekt: 'csv-tool' | 'fm-probe'): Auswertung {
  const vor = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
  if (projekt === 'fm-probe') {
    return { id: 'fm-probe-20261128-180000', projekt, zeit: vor(26), anlass: 'meilenstein', zeitraum: { von: vor(28), bis: vor(26), laufzeit_h: 1.8, aktiv_h: 1.4 },
      summe: { auftraege: 4, geliefert: 4, tasks_geliefert: 2, tasks_nacharbeit: 0, erstanlauf_quote: 1, leerlauf_worker: 0.18, punkte_gesamt: 9.5, punkte_je_auftrag: 2.4, schlange_median_min: 1, fliessband_pruef_median_min: 3, fliessband_naechster_median_min: 4, register: { gesamt: 3, fertig: 1 } },
      rollen: {
        taskmanager: { name: 'taskmanager', art: 'taskmanager', konto: 'konto2', anbieter: 'claude', modell: 'sonnet', auftraege: 0, geliefert: 0, tasks: 0, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: null, anteile: { arbeitet: 0.3, wartet: 0.7 }, punkte: 2.5, pro_stunde: 1.4 },
        'worker-1': { name: 'worker-1', art: 'worker', konto: 'codex', anbieter: 'codex', modell: 'gpt-6.2-sol', auftraege: 2, geliefert: 2, tasks: 2, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: 22, anteile: { arbeitet: 0.82, wartet: 0.18 }, punkte: 5, pro_stunde: 2.8 },
        pruefer: { name: 'pruefer', art: 'pruefer', konto: 'konto2', anbieter: 'claude', modell: 'opus', auftraege: 2, geliefert: 2, tasks: 0, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: 6, anteile: { arbeitet: 0.2, wartet: 0.65, fragt: 0.15 }, punkte: 2, pro_stunde: 1.1 },
      },
      regeln: { r16_auftrag_ueber_grenze: 0, r18_rueckgabe_ohne_commit: 0, r19_gleicher_anbieter: 0, r012_ziel_blockiert: 0 }, probleme: [],
      empfehlungen: [{ id: 'modell-billiger-claude-opus', art: 'start', stufe: 0, sicherheit: 'beobachtung', titel: 'Günstigeres Modell statt opus versuchen', text: 'Der Prüfer auf opus lieferte 2 Prüfungen ohne Nacharbeit. Für eine Empfehlung sind das noch zu wenige Daten.', belege: { tasks: 2 } }],
      teamvorschlag: { rollen: { orchestrator: 0, taskmanager: 1, worker: 1, pruefer: 1, tester: 0 }, zuordnung: { taskmanager: { konto: 'konto2', modell: 'sonnet' }, 'worker-1': { konto: 'codex', modell: 'gpt-6.2-sol' }, pruefer: { konto: 'konto2', modell: 'opus' } }, begruendung: ['Nur 2 Lieferungen mit Rückgabe: zu wenig, um die Besetzung zu beurteilen. Der Vorschlag bleibt beim bisherigen Team.', 'Nicht übernommen: Günstigeres Modell statt opus versuchen (Beobachtung, noch zu wenige Daten).'], veraendert: false },
      wirkung: [], grenze: { fuenf: 70, regel: 'Grundregel 16' } };
  }
  return {
    id: 'csv-tool-20261129-170000', projekt, zeit: vor(1), anlass: 'projektende', zeitraum: { von: vor(4), bis: vor(1), laufzeit_h: 3.1, aktiv_h: 2.6 },
    summe: { auftraege: 17, geliefert: 16, tasks_geliefert: 8, tasks_nacharbeit: 1, erstanlauf_quote: 0.875, leerlauf_worker: 0.31, punkte_gesamt: 41, punkte_je_auftrag: 2.6,
      schlange_median_min: 2, fliessband_pruef_median_min: 14, fliessband_naechster_median_min: 6, ziel_blockiert: 0, nicht_erreichbar: 1, register: { gesamt: 9, fertig: 8 } },
    rollen: {
      orchestrator: { name: 'orchestrator', art: 'orchestrator', konto: 'konto2', anbieter: 'claude', modell: 'opus', auftraege: 0, geliefert: 0, tasks: 0, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: null, anteile: { arbeitet: 0.22, wartet: 0.78 }, punkte: 7.5, pro_stunde: 2.4 },
      taskmanager: { name: 'taskmanager', art: 'taskmanager', konto: 'konto2', anbieter: 'claude', modell: 'sonnet', auftraege: 0, geliefert: 0, tasks: 0, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: null, anteile: { arbeitet: 0.41, wartet: 0.59 }, punkte: 6, pro_stunde: 1.9 },
      'worker-1': { name: 'worker-1', art: 'worker', konto: 'codex', anbieter: 'codex', modell: 'gpt-6.2-sol', auftraege: 5, geliefert: 5, tasks: 4, tasks_nacharbeit: 1, runden: 1, fail: 1, dauer_median_min: 21, anteile: { arbeitet: 0.78, wartet: 0.16, unerreichbar: 0.06 }, punkte: 11, pro_stunde: 3.5 },
      'worker-2': { name: 'worker-2', art: 'worker', konto: 'konto2', anbieter: 'claude', modell: 'sonnet', auftraege: 4, geliefert: 4, tasks: 4, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: 17, anteile: { arbeitet: 0.54, wartet: 0.46 }, punkte: 9, pro_stunde: 2.9 },
      pruefer: { name: 'pruefer', art: 'pruefer', konto: 'konto2', anbieter: 'claude', modell: 'opus', auftraege: 7, geliefert: 7, tasks: 0, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: 7, anteile: { arbeitet: 0.33, wartet: 0.67 }, punkte: 7.5, pro_stunde: 2.4 },
      tester: { name: 'tester', art: 'tester', konto: 'codex', anbieter: 'codex', modell: 'gpt-6-luna', auftraege: 1, geliefert: 0, tasks: 0, tasks_nacharbeit: 0, runden: 0, fail: 0, dauer_median_min: null, anteile: { arbeitet: 0.09, wartet: 0.91 }, punkte: null, pro_stunde: null },
    },
    regeln: { r16_auftrag_ueber_grenze: 0, r18_rueckgabe_ohne_commit: 0, r19_gleicher_anbieter: 4, r012_ziel_blockiert: 0 },
    probleme: ['fliessband_wartet', 'pruefer_gleicher_anbieter', 'nicht_erreichbar'],
    empfehlungen: [
      { id: 'pruefer-anbieter', art: 'start', stufe: 1, sicherheit: 'empfehlung', titel: 'Prüfer beim anderen Anbieter', text: 'Der Prüfer arbeitete beim selben Anbieter wie worker-2 (claude). Nächstes Mal den Prüfer auf Codex legen (Regel 19).', belege: { r19_gleicher_anbieter: 4 } },
      { id: 'tester-weg', art: 'start', stufe: 1, sicherheit: 'empfehlung', titel: 'Ohne Tester starten', text: 'Der Tester bekam 1 Auftrag und wartete 91 % der Zeit. Für Projekte dieser Größe ohne Tester starten.', belege: { tester_auftraege: 1 } },
      { id: 'fliessband', art: 'hinweis', stufe: 0, sicherheit: 'empfehlung', titel: 'Fließband: weniger Warten zwischen den Aufträgen', text: 'Nach einer Lieferung vergingen im Mittel 6 min bis zum nächsten Auftrag und 14 min bis zur Prüfung. Nächsten unabhängigen Auftrag sofort vergeben (Kandidat R-002).', belege: {}, kandidat: 'R-002' },
      { id: 'muster-pruefer_gleicher_anbieter', art: 'kandidat', stufe: 2, sicherheit: 'empfehlung', titel: 'Regelkandidat: Prüfung beim selben Anbieter wie der Worker', text: 'Tritt in 2 Projekten auf (csv-tool, wetter-app). Entwurf liegt bereit.', belege: { projekte: ['csv-tool', 'wetter-app'] },
        entwurf: '# Regelkandidat (Entwurf): Prüfung beim selben Anbieter wie der Worker\n\n- **Regeltext (Vorschlag):** Prüfaufträge nur an eine Rolle bei einem anderen Anbieter als der Entwickler; fehlt sie, Stufe 1 an den Orchestrator.' },
      { id: 'vorlage-standard', art: 'vorlage', stufe: 2, sicherheit: 'empfehlung', titel: 'Vorlage Standard anpassen (tester 1 → 0)', text: '2 Projekte mit der Vorlage Standard (csv-tool, wetter-app) kamen mit dieser Besetzung besser aus. Übernimmst du das, schlägt der Assistent die Vorlage künftig so vor.', belege: { projekte: ['csv-tool', 'wetter-app'] } },
    ],
    teamvorschlag: { rollen: { orchestrator: 1, taskmanager: 1, worker: 2, pruefer: 1, tester: 0 },
      zuordnung: { orchestrator: { konto: 'konto2', modell: 'opus' }, taskmanager: { konto: 'konto2', modell: 'sonnet' }, 'worker-1': { konto: 'codex', modell: 'gpt-6.2-sol' }, 'worker-2': { konto: 'konto2', modell: 'sonnet' }, pruefer: { konto: 'codex', modell: 'gpt-6.2-sol' } },
      begruendung: ['Der Prüfer arbeitete beim selben Anbieter wie worker-2 (claude). Nächstes Mal den Prüfer auf Codex legen (Regel 19).', 'Der Tester bekam 1 Auftrag und wartete 91 % der Zeit. Für Projekte dieser Größe ohne Tester starten.'], veraendert: true },
    wirkung: [{ id: 'fm-probe-20261128-180000/fliessband', titel: 'Fließband: weniger Warten zwischen den Aufträgen', kennzahl: 'fliessband_naechster_median_min', ausgangswert: 19, wert: 6, status: 'gewirkt' }],
    grenze: { fuenf: 80, regel: 'P-001' },
  };
}

const demoLernZustand = { entschieden: new Map<string, 'uebernehmen' | 'verwerfen'>(), kalibrierungAus: false, startvorschlag: 'aktiv' as Startvorschlag['status'], zurueck: new Set<string>(), ausgewertet: 0 };

function demoWissen(): Wissen {
  const csv = demoAuswertung('csv-tool');
  const sv: Startvorschlag = { id: csv.id, projekt: 'csv-tool', zeit: csv.zeit, rollen: csv.teamvorschlag.rollen, zuordnung: csv.teamvorschlag.zuordnung, begruendung: csv.teamvorschlag.begruendung, status: demoLernZustand.startvorschlag };
  const aenderung = (id: string, titel: string, projekt: string, status: Aenderung['status'], ziel: Aenderung['ziel'], messungen: Aenderung['messungen'] = [], quelle: Aenderung['quelle'] = 'auto'): Aenderung =>
    ({ id, quelle, empfehlung: id.split('/')[1], art: 'start', stufe: 1, titel, projekt, zeit: csv.zeit, ziel, status: demoLernZustand.zurueck.has(id) ? 'zurueckgenommen' : status, messungen });
  return {
    projekte: [{ id: csv.id, projekt: 'csv-tool', zeit: csv.zeit, probleme: csv.probleme }, { id: 'fm-probe-20261128-180000', projekt: 'fm-probe', zeit: demoAuswertung('fm-probe').zeit, probleme: [] }],
    kalibrierung: { stand: csv.zeit, werte: {
      'claude|opus': { pro_stunde: 2.4, arbeit_h: 9.6, projekte: 3 }, 'claude|sonnet': { pro_stunde: 2.3, arbeit_h: 12.4, projekte: 3 },
      'codex|gpt-6.2-sol': { pro_stunde: 3.2, arbeit_h: 6.2, projekte: 2 }, 'codex|gpt-6-luna': { pro_stunde: 0.4, arbeit_h: 0.3, projekte: 1 } } },
    startvorschlag: sv,
    aenderungen: [
      aenderung(`${csv.id}/pruefer-anbieter`, 'Prüfer beim anderen Anbieter', 'csv-tool', 'aktiv', { kennzahl: 'r19_gleicher_anbieter', richtung: 'sinken', ausgangswert: 4 }),
      aenderung(`${csv.id}/tester-weg`, 'Ohne Tester starten', 'csv-tool', 'aktiv', { kennzahl: 'punkte_je_auftrag', richtung: 'sinken', ausgangswert: 2.6 }),
      aenderung('fm-probe-20261128-180000/fliessband', 'Fließband: weniger Warten zwischen den Aufträgen', 'fm-probe', 'gewirkt', { kennzahl: 'fliessband_naechster_median_min', richtung: 'sinken', ausgangswert: 19 },
        [{ projekt: 'csv-tool', wert: 6, zeit: csv.zeit, status: 'gewirkt' }], 'nils'),
    ],
    entscheidungen: demoLernZustand.kalibrierungAus ? { kalibrierung_aus: true } : {},
    vorlagen: demoLernZustand.entschieden.get('vorlage-standard') === 'uebernehmen' ? { standard: { orchestrator: 1, taskmanager: 1, worker: 2, pruefer: 1, tester: 0 } } : {},
    muster: [{ schluessel: 'pruefer_gleicher_anbieter', titel: 'Prüfung beim selben Anbieter wie der Worker', projekte: ['csv-tool', 'wetter-app'], anzahl: 2, kandidat: null, entwurf: '' },
      { schluessel: 'fliessband_wartet', titel: 'Lange Wartezeit zwischen Lieferung, Prüfung und nächstem Auftrag', projekte: ['csv-tool', 'fm-probe'], anzahl: 2, kandidat: 'R-002', entwurf: '' }],
  };
}

export function demoLernen(projekt: string | null): LernenAntwort | null {
  if (projekt && !['csv-tool', 'fm-probe'].includes(projekt)) return null;
  const a = demoAuswertung((projekt || 'csv-tool') as 'csv-tool' | 'fm-probe');
  if (demoLernZustand.ausgewertet && a.projekt === 'csv-tool') a.zeit = new Date(demoLernZustand.ausgewertet).toISOString();
  const entschieden: LernenAntwort['entschieden'] = {};
  if (a.projekt === 'csv-tool') for (const [k, v] of demoLernZustand.entschieden) entschieden[k] = v;
  return { projekte: ['csv-tool', 'fm-probe'], auswertung: a, wissen: demoWissen(), entschieden };
}

export function demoLernenAktion(a: { aktion: string; projekt?: unknown; empfehlung?: unknown; entscheidung?: unknown; aenderung?: unknown; an?: unknown }): { ok: boolean; fehler?: string } {
  if (a.aktion === 'auswerten') {
    if (!['csv-tool', 'fm-probe'].includes(String(a.projekt))) return { ok: false, fehler: 'Projekt nicht gefunden.' };
    demoLernZustand.ausgewertet = Date.now();
    return { ok: true };
  }
  if (a.aktion === 'entscheiden') {
    const e = String(a.empfehlung);
    if (a.projekt !== 'csv-tool' || !(e === 'teamvorschlag' || demoAuswertung('csv-tool').empfehlungen.some((x) => x.id === e))) return { ok: false, fehler: 'Empfehlung gibt es in der letzten Auswertung nicht.' };
    if (a.entscheidung !== 'uebernehmen' && a.entscheidung !== 'verwerfen') return { ok: false, fehler: 'Entscheidung: uebernehmen oder verwerfen.' };
    demoLernZustand.entschieden.set(e, a.entscheidung);
    if (e === 'teamvorschlag') demoLernZustand.startvorschlag = a.entscheidung === 'verwerfen' ? 'verworfen' : 'aktiv';
    return { ok: true };
  }
  if (a.aktion === 'zuruecknehmen') {
    if (typeof a.aenderung !== 'string' || !demoWissen().aenderungen.some((x) => x.id === a.aenderung)) return { ok: false, fehler: 'Änderung nicht gefunden.' };
    demoLernZustand.zurueck.add(a.aenderung);
    return { ok: true };
  }
  if (a.aktion === 'kalibrierung') {
    if (typeof a.an !== 'boolean') return { ok: false, fehler: 'an fehlt.' };
    demoLernZustand.kalibrierungAus = !a.an;
    return { ok: true };
  }
  return { ok: false, fehler: 'Unbekannte Aktion.' };
}

export const DEMO_PROJEKTE: Projekt[] = [
  { name: 'csv-tool', zustand: 'läuft gerade' }, { name: 'fm-probe', zustand: 'läuft gerade' },
  { name: 'wetter-app', zustand: 'zuletzt am 18.11.' }, { name: 'rezepte', zustand: 'zuletzt am 16.11.' },
];
