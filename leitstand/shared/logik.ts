// Reine Logik ohne Ein-/Ausgabe: von Server und Oberfläche genutzt, mit Vitest geprüft.
import type { BrettAuftrag, Ereignis, EreignisArt, Grenze, KalibrierWert, Kalibrierung, Konto, KontoId, Lage, Plan, RollenArt, Rollenzahl, Sitzung, SitzungsZustand, Spalte, Startvorschlag, VerlaufPunkt, Vorlage, Zuordnung } from './typen.ts';

export const ROLLEN_REIHENFOLGE: RollenArt[] = ['orchestrator', 'taskmanager', 'worker', 'pruefer', 'tester'];
export const MAX_WORKER = 4;

export const VORLAGEN: Vorlage[] = [
  { id: 'klein', name: 'Klein', text: 'Für kleine Aufgaben und zum Ausprobieren.', rollen: { orchestrator: 0, taskmanager: 1, worker: 1, pruefer: 1, tester: 0 } },
  { id: 'standard', name: 'Standard', text: 'Für normale Projekte mit mehreren Schritten.', rollen: { orchestrator: 1, taskmanager: 1, worker: 2, pruefer: 1, tester: 1 } },
  { id: 'gross', name: 'Groß', text: 'Für große Vorhaben, verbraucht deutlich mehr.', rollen: { orchestrator: 1, taskmanager: 1, worker: 4, pruefer: 1, tester: 1 } },
];

/** Rollenname im Team, wie ihn Teamstart und Brücke verwenden. */
export interface Instanz { key: string; rolle: RollenArt }
export function instanzen(rollen: Rollenzahl): Instanz[] {
  const out: Instanz[] = [];
  for (const r of ROLLEN_REIHENFOLGE) {
    const n = Math.max(0, Math.floor(rollen[r] || 0));
    for (let i = 1; i <= n; i++) out.push({ key: r === 'worker' ? `worker-${i}` : r, rolle: r });
  }
  return out;
}

export const ANBIETER_VON: Record<KontoId, 'claude' | 'codex' | 'gemini'> = { konto1: 'claude', konto2: 'claude', codex: 'codex', agy: 'gemini', gemini: 'gemini' };

/** Anbieter hinter Konto und Modell: Antigravity mit Claude-Modell ist Claude, nicht Gemini (Regel 19; wie anbieter_von in fm_lernen.py). */
export function anbieterVon(konto: KontoId, modell?: string | null): 'claude' | 'codex' | 'gemini' {
  const m = String(modell || '').toLowerCase();
  if (konto === 'agy' || konto === 'gemini') {
    if (/claude|opus|sonnet|haiku/.test(m)) return 'claude';
    if (/\bgpt|codex/.test(m)) return 'codex';
  }
  return ANBIETER_VON[konto];
}

function modellVon(k: Konto | undefined, wunsch: string[]): string {
  if (!k || !k.modelle.length) return '';
  for (const w of wunsch) { const m = k.modelle.find((x) => x.id === w); if (m) return m.id; }
  return k.modelle[0].id;
}

/**
 * Vorschlag Anbieter/Modell je Rolle aus den bereiten Konten.
 * Grundsätze (B.9): Prüfer bei anderem Anbieter als die Worker, Opus für schwierige Logik, Codex für Routine.
 * Gemini ist optional und sein Verbrauch unbekannt (vorsichtig): Es kommt nur dann in den Vorschlag, wenn es sonst
 * keinen zweiten Anbieter gibt (dann als unabhängiger Prüfer) oder wenn gar nichts anderes bereit ist.
 */
export function vorschlagZuordnung(rollen: Rollenzahl, konten: Konto[]): Record<string, Zuordnung> {
  const bereit = (id: KontoId) => konten.find((k) => k.id === id && k.bereit);
  const claude = bereit('konto2') || bereit('konto1');
  const codex = bereit('codex');
  const gemini = bereit('agy') || bereit('gemini');
  const z: Record<string, Zuordnung> = {};
  const c = (modelle: string[]): Zuordnung | null => (claude ? { konto: claude.id, modell: modellVon(claude, modelle) } : null);
  const x = (): Zuordnung | null => (codex ? { konto: codex.id, modell: modellVon(codex, []) } : null);
  const g = (modelle: string[]): Zuordnung | null => (gemini ? { konto: gemini.id, modell: modellVon(gemini, modelle) } : null);
  // Bei Antigravity zuerst die Gemini-Modelle (die Claude-Modelle dort wären kein anderer Anbieter als Claude)
  const GROSS = ['gemini-3.8-flash-high', 'gemini-2.5-pro', 'auto'];
  const FLINK = ['gemini-3.8-flash-medium', 'gemini-3.5-flash', 'gemini-2.5-flash', 'auto'];
  for (const inst of instanzen(rollen)) {
    let w: Zuordnung | null = null;
    if (inst.rolle === 'orchestrator') w = c(['opus']) || x() || g(GROSS);
    else if (inst.rolle === 'taskmanager') w = c(['sonnet']) || x() || g(FLINK);
    else if (inst.rolle === 'worker') {
      const n = Number(inst.key.split('-')[1]);
      w = (n % 2 === 1 ? x() || c(['sonnet']) : c(['sonnet']) || x()) || g(FLINK);
    } else if (inst.rolle === 'pruefer') w = (!codex && claude && gemini ? g(GROSS) : null) || c(['opus']) || x() || g(GROSS);
    else if (inst.rolle === 'tester') w = x() || c(['haiku', 'sonnet']) || g(FLINK);
    if (w) z[inst.key] = w;
  }
  return z;
}

/** Konten ohne Verbrauchsmessung (Gemini, Antigravity): Schätzung bewusst hoch, Anzeige „vorsichtig geschätzt“. */
export function verbrauchUnbekannt(konto: KontoId): boolean {
  return konto === 'gemini' || konto === 'agy';
}

/** Hinweis, wenn Prüfer und alle Worker beim selben Anbieter sind (Regel 19). */
export function pruefHinweis(plan: Pick<Plan, 'rollen' | 'zuordnung'>): string | null {
  const inst = instanzen(plan.rollen);
  const pr = inst.find((i) => i.rolle === 'pruefer');
  const wk = inst.filter((i) => i.rolle === 'worker');
  if (!pr || !wk.length || !plan.zuordnung[pr.key]) return null;
  const pa = anbieterVon(plan.zuordnung[pr.key].konto, plan.zuordnung[pr.key].modell);
  const andere = wk.some((w) => plan.zuordnung[w.key] && anbieterVon(plan.zuordnung[w.key].konto, plan.zuordnung[w.key].modell) !== pa);
  return andere ? null : 'Prüfer und alle Worker arbeiten beim selben Anbieter. Besser: Prüfer oder einen Worker auf den anderen Anbieter legen, damit unabhängig geprüft wird.';
}

/** Grobe Startwerte: Prozent des 5-h-Fensters pro Arbeitsstunde und Rolle. Werden durch gemessene Werte ersetzt (AP11);
 *  dieselben Werte rechnet fm_lernen.startwert (Plausibilitätsgrenze), Abgleich in tests/gemeinsam/startwerte.json. */
export function startwertProStunde(konto: KontoId, modell: string): number {
  const m = modell.toLowerCase();
  if (ANBIETER_VON[konto] === 'claude') return m.includes('opus') ? 9 : m.includes('haiku') ? 1.5 : 4;
  if (konto === 'codex') return m.includes('luna') || m.includes('mini') ? 2.5 : 5;
  // Gemini: noch kein Messwert -> unbekannt = vorsichtig, also eher zu hoch als zu niedrig
  if (verbrauchUnbekannt(konto)) return m.includes('lite') || m.endsWith('-low') ? 5 : m.includes('flash') ? 7 : 10;
  return 4;
}

/** Ab so vielen gemessenen Arbeitsstunden ersetzt der Messwert den Startwert. */
export const KALIBRIERUNG_MIN_STUNDEN = 0.5;

/** Gemessener Verbrauch je Anbieter und Modell (fm-auswertung.py, Schlüssel „anbieter|modell“), falls genug Messzeit vorliegt. */
export function messwert(konto: KontoId, modell: string, kal?: Kalibrierung | null): KalibrierWert | null {
  if (!kal || verbrauchUnbekannt(konto)) return null;
  const w = kal.werte?.[`${ANBIETER_VON[konto]}|${(modell || 'standard').toLowerCase()}`];
  return w && w.pro_stunde != null && w.arbeit_h >= KALIBRIERUNG_MIN_STUNDEN ? w : null;
}

export function verbrauchProStunde(konto: KontoId, modell: string, kal?: Kalibrierung | null): number {
  return messwert(konto, modell, kal)?.pro_stunde ?? startwertProStunde(konto, modell);
}

export function schaetzung(plan: Pick<Plan, 'rollen' | 'zuordnung'>, kal?: Kalibrierung | null): Partial<Record<KontoId, number>> {
  const je: Partial<Record<KontoId, number>> = {};
  for (const inst of instanzen(plan.rollen)) {
    const z = plan.zuordnung[inst.key];
    if (!z) continue;
    je[z.konto] = (je[z.konto] || 0) + verbrauchProStunde(z.konto, z.modell, kal);
  }
  return je;
}

/** Ist die Schätzung eines Kontos im Plan (ganz oder teilweise) gemessen? Für die Anzeige „gemessen“ statt „grob geschätzt“. */
export function schaetzungGemessen(plan: Pick<Plan, 'rollen' | 'zuordnung'>, konto: KontoId, kal?: Kalibrierung | null): boolean {
  return instanzen(plan.rollen).some((i) => plan.zuordnung[i.key]?.konto === konto && !!messwert(konto, plan.zuordnung[i.key].modell, kal));
}

/** Startvorschlag aus einer Auswertung in Rollen und Zuordnung für den Assistenten. Nur bereite Konten und vorhandene Modelle;
 *  was nicht passt, bleibt offen und der übliche Vorschlag füllt es auf. */
export function planAusStartvorschlag(sv: Startvorschlag, konten: Konto[]): { rollen: Rollenzahl; zuordnung: Record<string, Zuordnung>; offen: string[] } {
  const rollen: Rollenzahl = { orchestrator: 0, taskmanager: 1, worker: 1, pruefer: 0, tester: 0 };
  for (const r of ROLLEN_REIHENFOLGE) rollen[r] = Math.max(0, Math.floor(Number(sv.rollen?.[r]) || 0));
  rollen.taskmanager = 1;
  rollen.worker = Math.min(MAX_WORKER, Math.max(1, rollen.worker));
  for (const r of ['orchestrator', 'pruefer', 'tester'] as const) rollen[r] = rollen[r] ? 1 : 0;
  const zuordnung: Record<string, Zuordnung> = {};
  const offen: string[] = [];
  for (const i of instanzen(rollen)) {
    const z = sv.zuordnung?.[i.key];
    const k = z && konten.find((x) => x.id === z.konto && x.bereit);
    if (!k) { offen.push(i.key); continue; }
    const modell = z.modell && k.modelle.some((m) => m.id === z.modell) ? z.modell : k.modelle[0]?.id;
    if (modell) zuordnung[i.key] = { konto: k.id, modell }; else offen.push(i.key);
  }
  return { rollen, zuordnung, offen };
}

/** Vorlagen mit den von Nils übernommenen Anpassungen aus dem Lernen (Stufe 2). */
export function vorlagenMitWissen(gelernt?: Partial<Record<string, Rollenzahl>> | null): (Vorlage & { angepasst?: boolean })[] {
  return VORLAGEN.map((v) => (gelernt?.[v.id] ? { ...v, rollen: { ...gelernt[v.id]! }, angepasst: true } : v));
}

/** Projekte von Little Boy (JUB-Team) sind für Fat Man tabu (Auftrag B.2). */
export function geschuetzt(projekt: string): boolean {
  return /^jub-trainer/.test(projekt);
}

/** Prüft einen Plan vor dem Start. Leere Liste = startbereit. */
export function pruefePlan(plan: Plan, konten: Konto[]): string[] {
  const f: string[] = [];
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(plan.projekt || '')) f.push('Projektname: nur Kleinbuchstaben, Ziffern und Bindestrich, 2 bis 41 Zeichen.');
  else if (geschuetzt(plan.projekt)) f.push('Projekte „jub-trainer…“ gehören Little Boy und sind für Fat Man gesperrt.');
  if (!['node', 'python', 'web', 'allgemein'].includes(plan.art)) f.push('Unbekannte Projektart.');
  if ((plan.rollen.taskmanager || 0) !== 1) f.push('Ein Taskmanager ist immer dabei.');
  if ((plan.rollen.worker || 0) < 1 || plan.rollen.worker > MAX_WORKER) f.push(`Zwischen 1 und ${MAX_WORKER} Worker.`);
  for (const r of ['orchestrator', 'pruefer', 'tester'] as const) if (![0, 1].includes(plan.rollen[r] || 0)) f.push(`${r}: 0 oder 1.`);
  for (const inst of instanzen(plan.rollen)) {
    const z = plan.zuordnung[inst.key];
    const k = z && konten.find((x) => x.id === z.konto);
    if (!z || !k) { f.push(`${inst.key}: kein Anbieter gewählt.`); continue; }
    if (!k.bereit) f.push(`${inst.key}: ${k.name} ist nicht wählbar (${k.grund || 'nicht bereit'}).`);
    else if (!k.modelle.some((m) => m.id === z.modell)) f.push(`${inst.key}: Modell „${z.modell}“ gibt es bei ${k.name} nicht.`);
  }
  if (plan.startvorschlag !== undefined && (typeof plan.startvorschlag !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(plan.startvorschlag))) f.push('Startvorschlag ungültig.');
  if (!(plan.grenze5 >= 50 && plan.grenze5 <= 100)) f.push('Grenze 5-h-Fenster zwischen 50 und 100 %.');
  if (!(plan.grenzeWoche >= 50 && plan.grenzeWoche <= 100)) f.push('Grenze Woche zwischen 50 und 100 %.');
  return f;
}

/** Argumente für werkzeuge/team-start-wsl.ps1 aus einem geprüften Plan. */
export function planZuArgs(plan: Plan): string[] {
  const inst = instanzen(plan.rollen);
  const name = (k: string) => (k === 'pruefer' ? 'pruefer' : k);
  const args = ['-Projekt', plan.projekt, '-Worker', String(plan.rollen.worker), '-Terminal', 'herdr', '-Konto', 'konto2'];
  if (plan.rollen.pruefer) args.push('-Pruefer');
  if (plan.rollen.tester) args.push('-Tester');
  if (!plan.rollen.orchestrator) args.push('-OhneOrchestrator');
  if (!plan.telegram) args.push('-OhneFunk');
  const konten = inst.filter((i) => plan.zuordnung[i.key].konto !== 'konto2').map((i) => `${name(i.key)}:${plan.zuordnung[i.key].konto}`);
  if (konten.length) args.push('-Konten', konten.join(','));
  const modelle = inst.filter((i) => plan.zuordnung[i.key].modell).map((i) => `${name(i.key)}:${plan.zuordnung[i.key].modell}`);
  if (modelle.length) args.push('-Modelle', modelle.join(','));
  return args;
}

export interface AmpelBild { farbe: 'gruen' | 'gelb' | 'rot' | 'leer'; titel: string; text: string }

/** Gesamtzustand mit einem Satz Klartext (B.9 Startseite). */
export function ampel(lage: Pick<Lage, 'sitzungen' | 'herdr'>): AmpelBild {
  const s = lage.sitzungen;
  const wartend = s.filter((x) => x.zustand === 'wartet');
  const steht = s.filter((x) => x.zustand === 'steht');
  const liste = (xs: { projekt: string }[]) => xs.map((x) => x.projekt).join(', ');
  if (!lage.herdr && !s.length) return { farbe: 'leer', titel: 'Gerade läuft kein Team.', text: 'Starte eine neue Sitzung, dann siehst du hier, was dein Team tut.' };
  if (steht.length) {
    return { farbe: 'rot', titel: steht.length === 1 ? `Die Sitzung ${steht[0].projekt} steht.` : `${steht.length} Sitzungen stehen.`,
      text: `Keine Rolle in ${liste(steht)} ist mehr aktiv. Sieh im Terminal nach oder starte die Sitzung neu.` };
  }
  if (wartend.length) {
    const rest = s.filter((x) => x.zustand === 'laeuft');
    return { farbe: 'gelb', titel: wartend.length === 1 ? 'Eine Sitzung wartet auf dich.' : `${wartend.length} Sitzungen warten auf dich.`,
      text: `In ${liste(wartend)} braucht eine Rolle deine Antwort.${rest.length ? ` ${liste(rest)} ${rest.length === 1 ? 'läuft' : 'laufen'} normal weiter.` : ''}` };
  }
  if (!s.length) return { farbe: 'leer', titel: 'Gerade läuft kein Team.', text: 'Starte eine neue Sitzung, dann siehst du hier, was dein Team tut.' };
  const laufen = s.filter((x) => x.zustand === 'laeuft');
  if (!laufen.length) return { farbe: 'gruen', titel: 'Alles ruhig.', text: `Alle Sitzungen sind pausiert: ${liste(s)}.` };
  const aktiv = laufen.some((x) => x.team.some((m) => m.zustand === 'arbeitet'));
  if (!aktiv) return { farbe: 'gruen', titel: laufen.length === 1 ? 'Dein Team ist bereit.' : 'Deine Teams sind bereit.', text: `Alle Rollen warten auf den nächsten Auftrag. Laufend: ${liste(laufen)}.` };
  return { farbe: 'gruen', titel: laufen.length === 1 ? 'Dein Team arbeitet.' : `${laufen.length} Teams arbeiten.`, text: `Nichts wartet auf dich. Laufend: ${liste(laufen)}.` };
}

/** Kurzlage für den Tray-Starter (AP9, F8): nur Ampel und Projektnamen. Keine Rollen, Modelle, Konten oder Fragetexte. */
export interface KurzLage {
  zeit: string;
  farbe: AmpelBild['farbe'];
  titel: string;
  text: string;
  wartet: string[];
  steht: string[];
  sitzungen: { projekt: string; zustand: SitzungsZustand }[];
  /** Tray 1.1: nur Prozentwerte je Konto, die gemessen sind oder deren Konto bereit ist. Keine Namen von Anmeldedateien, nichts Geheimes. */
  konten: { id: KontoId; kurz: string; fuenf: number | null; woche: number | null }[];
}

export function kurzLage(lage: Pick<Lage, 'zeit' | 'sitzungen' | 'herdr'> & { konten?: Konto[] }): KurzLage {
  const a = ampel(lage);
  const mit = (z: SitzungsZustand) => lage.sitzungen.filter((s) => s.zustand === z).map((s) => s.projekt);
  const prozent = (x: number | null) => (x == null ? null : Math.round(x));
  return {
    zeit: lage.zeit, farbe: a.farbe, titel: a.titel, text: a.text,
    wartet: mit('wartet'), steht: mit('steht'),
    sitzungen: lage.sitzungen.map((s) => ({ projekt: s.projekt, zustand: s.zustand })),
    konten: (lage.konten || []).filter((k) => k.bereit || k.fuenfStunden != null || k.woche != null)
      .map((k) => ({ id: k.id, kurz: k.kurz, fuenf: prozent(k.fuenfStunden), woche: prozent(k.woche) })),
  };
}

/** Claude Konto 1 gehört bis einschließlich 23.11.2026 Little Boy/JUB (B.9). */
export function konto1Gesperrt(jetzt: Date): boolean {
  return jetzt < new Date('2026-11-24T00:00:00+01:00');
}

export function dauerSeit(iso: string | null, jetzt: Date): string {
  if (!iso) return '';
  const ms = jetzt.getTime() - new Date(iso).getTime();
  if (!(ms >= 0)) return '';
  const min = Math.floor(ms / 60000);
  if (min < 60) return `seit ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `seit ${h} h ${min % 60} min` : `seit ${Math.floor(h / 24)} Tagen`;
}

export function resetText(unix: number | null, jetzt: Date): string {
  if (!unix) return '';
  const min = Math.round((unix * 1000 - jetzt.getTime()) / 60000);
  if (min <= 0) return 'Fenster beginnt neu';
  return min < 60 ? `neu in ${min} min` : `neu in ${Math.floor(min / 60)} h ${min % 60} min`;
}

/* ======================= Ausbau AP10: Brett, Verlauf, Protokoll (rein, ohne Ein-/Ausgabe) ======================= */

/** Zeit aus den Werkzeugen (2026-11-28T18:01:02+0100 oder ISO) in Unix-Sekunden; ungültig = null. */
export function zeitSek(s: unknown): number | null {
  if (typeof s !== 'string' || !s) return null;
  const d = new Date(s.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return isNaN(d.getTime()) ? null : Math.round(d.getTime() / 1000);
}

const kurz = (x: unknown, n = 160): string => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const TASK_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/;

/** Registerstatus (frei formuliert, Deutsch oder Englisch) auf eine Brettspalte abbilden. Unbekanntes bleibt „offen“. */
/** Registerstatus ist Freitext („PASS (Runde 2) – abgenommen“, „erledigt: T-6-N1 PASS“): Ein Fertig-Wort zählt, solange
 *  es nicht verneint ist. Wie fertig_aus in werkzeuge/wsl/fm_lernen.py; gemeinsame Fälle in tests/gemeinsam/status-faelle.json. */
export function istFertigStatus(status: unknown): boolean {
  const s = String(status ?? '').trim();
  return /\b(abgenommen|erledigt|integriert|merged|gemergt|done|fertig|pass(?:ed)?)\b/i.test(s)
    && !/\b(nicht|noch\s+nicht|kein)\s+(fertig|abgenommen|erledigt|bestanden|done)\b/i.test(s);
}

export function spalteAus(status: string): Spalte {
  const s = String(status || '').trim().toLowerCase();
  if (istFertigStatus(s)) return 'fertig';
  if (/(block|stufe.?2|wartet.?auf.?nils|fehl|fail|abgebrochen|abgelehnt|konflikt)/.test(s)) return 'blockiert';
  if (/(pruef|prüf|review|test|abnahme|geliefert|delivered)/.test(s)) return 'pruefung';
  if (/(arbeit|vergeben|zugestellt|running|läuft|laeuft|progress|aktiv|gestartet|started)/.test(s)) return 'arbeit';
  return 'offen';
}

/** Register (tasks.json, vom Taskmanager geschrieben) in Brett-Aufträge. Felder werden tolerant gelesen und gekürzt. */
export function brettAus(register: unknown, rueckgaben: Set<string>): BrettAuftrag[] {
  const tasks = (register as { tasks?: unknown })?.tasks;
  if (!Array.isArray(tasks)) return [];
  const out: BrettAuftrag[] = [];
  for (const roh of tasks.slice(0, 500)) {
    const t = (roh || {}) as Record<string, unknown>;
    const id = String(t.task_id ?? t.id ?? '');
    if (!TASK_ID.test(id) || out.some((a) => a.id === id)) continue;
    const status = kurz(t.status, 40) || 'offen';
    const an = kurz(t.an ?? t.zugewiesen ?? t.assignee ?? t.worker ?? t.rolle, 40) || null;
    const commit = kurz(t.commit ?? t.commit_id ?? t.head, 40);
    out.push({ id, titel: kurz(t.titel ?? t.title ?? t.beschreibung, 140) || id, status, spalte: spalteAus(status), an,
      commit: /^[0-9a-f]{7,40}$/i.test(commit) ? commit.slice(0, 12) : null, rueckgabe: rueckgaben.has(id) });
  }
  return out;
}

/** Verbrauchslog (verbrauch/<konto>/log.jsonl) in Punkte; sortiert, gleiche Zeit nur einmal. */
export function verlaufAus(zeilen: unknown[], abSek = 0): VerlaufPunkt[] {
  const zahl = (x: unknown) => (typeof x === 'number' && isFinite(x) ? Math.max(0, Math.min(100, Math.round(x * 10) / 10)) : null);
  const m = new Map<number, VerlaufPunkt>();
  for (const z of zeilen) {
    const r = (z || {}) as Record<string, unknown>;
    const t = zeitSek(r.zeit);
    if (t == null || t < abSek) continue;
    const p = { t, fuenf: zahl(r.fuenf_stunden_prozent), woche: zahl(r.woche_prozent) };
    if (p.fuenf == null && p.woche == null) continue;
    m.set(t, p);
  }
  return [...m.values()].sort((a, b) => a.t - b.t);
}

/* ---------- Kontingentgrenze je Projekt (Grundregel 16, Projektregeln in CLAUDE.md) ---------- */

/** Grundregel 16 der Bibliothek (Grundregeln V002): über 70 % im 5-h-Fenster keine neuen Aufträge,
 *  über 85 % im 5-h-Fenster oder 80 % der Woche Stufe 2. Gilt, solange das Projekt nichts anderes regelt. */
export const GRENZE_STANDARD: Grenze = { fuenf: 70, stufe2Fuenf: 85, stufe2Woche: 80, quelle: 'standard', regel: 'Grundregel 16' };

const PROZENT = /(\d{1,3}(?:[.,]\d)?)\s*(?:%|prozent\b)/gi;
const KONTINGENT_WORT = /kontingent|regel\s*16|5[\s-]*(?:h\b|std|stunden)|fünf[\s-]*stunden|fuenf[\s-]*stunden|schwelle|grenze|limit|quota|verbrauch|woche|neuen?\s+auftr|neue\s+arbeit|stufe\s*2/i;
const ALTER_WERT = /(?:statt|anstatt|anstelle(?:\s+von)?|bisher|vorher|früher|frueher|nicht\s+mehr)\s*\(?\s*$/i;
const REGEL_ID = /\bP-?\d{3}\b/; // P-001, P002 (nicht „P1“, das sind oft Prioritäten)

type GrenzFeld = 'fuenf' | 'stufe2Fuenf' | 'stufe2Woche';

/** Prozentwerte einer Regelzeile den Feldern zuordnen. „90 % statt 70 %“ nimmt 90; „Stufe 2“ und „Woche“ entscheiden das Feld. */
function grenzWerte(zeile: string): Partial<Record<GrenzFeld, number>> {
  const out: Partial<Record<GrenzFeld, number>> = {};
  const treffer = [...zeile.matchAll(PROZENT)];
  // Satzteile: Semikolon und Satzende trennen, Kommas nicht (Regel 16: „über 85 % … oder über 80 % … gilt Stufe 2“)
  const satzVon = (i: number) => Math.max(zeile.lastIndexOf(';', i), zeile.lastIndexOf('. ', i)) + 1;
  const satzBis = (i: number) => { const r = zeile.slice(i).search(/;|\.\s|\.$/); return r < 0 ? zeile.length : i + r; };
  let vorEnde = 0;
  treffer.forEach((t, n) => {
    const wert = Number(t[1].replace(',', '.'));
    const start = t.index ?? 0, ende = start + t[0].length;
    const von = Math.max(vorEnde, satzVon(start)), bis = Math.min(treffer[n + 1]?.index ?? zeile.length, satzBis(ende));
    vorEnde = ende;
    const vor = zeile.slice(von, start), nach = zeile.slice(ende, Math.max(ende, bis));
    if (!(wert > 0 && wert <= 100) || ALTER_WERT.test(vor)) return;
    const nah = `${vor} ${nach}`.toLowerCase();
    if (/kontext/.test(nah)) return; // „70 % Kontextfüllung“ ist kein Kontingent
    const satz = zeile.slice(satzVon(start), satzBis(ende)).toLowerCase();
    let feld: GrenzFeld = 'fuenf';
    if (!/keine\s+neuen?|keine\s+neue\s+arbeit/.test(nah)) {
      const stufe2 = /stufe\s*2/.test(nah) || /stufe\s*2/.test(satz);
      if (/woche/.test(nah)) feld = 'stufe2Woche';
      else if (stufe2) feld = 'stufe2Fuenf';
    }
    if (out[feld] == null) out[feld] = wert;
  });
  return out;
}

/**
 * Projektregeln aus der CLAUDE.md eines Projekts lesen. Zählt nur, was als Projektregel erkennbar ist: eine Zeile mit
 * Kennung (P-001, P002 …), Zeilen unter einer Überschrift mit Kennung und Zeilen im Abschnitt „Projektspezifische Regeln“.
 * Die Zeile muss vom Kontingent handeln und einen Prozentwert nennen. Codeblöcke und Kommentare zählen nicht.
 * Nicht geregelte Werte kommen aus Grundregel 16.
 */
export function grenzeAusRegeln(text: string): Grenze {
  const g: Grenze = { ...GRENZE_STANDARD };
  const gesetzt = new Set<GrenzFeld>();
  const ids: string[] = [];
  let wortlaut = '';
  let imAbschnitt = false, abschnittEbene = 0, kopfId = '', kopfText = '';
  let block: { id: string; einzug: number } | null = null;
  let code = false, kommentar = false;
  for (const roh of String(text || '').split(/\r?\n/).slice(0, 3000)) {
    if (/^\s*(```|~~~)/.test(roh)) { code = !code; continue; }
    if (code) continue;
    let zeile = roh;
    if (kommentar) { const e = zeile.indexOf('-->'); if (e < 0) continue; zeile = zeile.slice(e + 3); kommentar = false; }
    zeile = zeile.replace(/<!--.*?-->/g, '');
    const k = zeile.indexOf('<!--');
    if (k >= 0) { zeile = zeile.slice(0, k); kommentar = true; }
    const kopf = /^\s*(#{1,6})\s+(.*)$/.exec(zeile);
    if (kopf) {
      const ebene = kopf[1].length;
      if (imAbschnitt && ebene <= abschnittEbene) imAbschnitt = false;
      if (/projekt/i.test(kopf[2]) && /regel/i.test(kopf[2])) { imAbschnitt = true; abschnittEbene = ebene; }
      kopfId = REGEL_ID.exec(kopf[2])?.[0] ?? '';
      kopfText = kopfId ? kopf[2] : '';
      block = null;
      if (!kopfId) continue; // eine Überschrift mit Kennung kann selbst die Regel tragen
    }
    if (!zeile.trim()) continue;
    const einzug = zeile.search(/\S/);
    const eigeneId = REGEL_ID.exec(zeile)?.[0] ?? '';
    if (eigeneId) block = { id: eigeneId, einzug };
    else if (block && einzug <= block.einzug) block = null;
    const nummer = /^\s*(?:[-*+]\s+)?(\d{1,2}[a-z]?)[.)]\s/.exec(zeile)?.[1];
    const id = eigeneId || block?.id || kopfId || (imAbschnitt ? (nummer ? `Projektregel ${nummer}` : 'Projektregel') : '');
    if (!id || !KONTINGENT_WORT.test(`${kopfText} ${zeile}`)) continue;
    const werte = grenzWerte(zeile);
    let neu = false;
    for (const f of Object.keys(werte) as GrenzFeld[]) {
      if (gesetzt.has(f)) continue;
      g[f] = werte[f]!;
      gesetzt.add(f);
      neu = true;
    }
    if (neu) {
      if (!ids.includes(id)) ids.push(id);
      if (!wortlaut) wortlaut = zeile.replace(/[*_`]/g, '').replace(/^\s*(?:[-*+]|#{1,6})\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 200);
    }
  }
  if (!gesetzt.size) return g;
  return { ...g, quelle: 'projektregel', regel: ids.join(', '), text: wortlaut };
}

/** „Projektregel P-001“ oder „Grundregel 16“. */
export function regelName(g: Grenze): string {
  return g.quelle === 'standard' || /^Projektregel/.test(g.regel) ? g.regel : `Projektregel ${g.regel}`;
}

/** Satz für Nils: was die Grenze bedeutet und woher sie kommt. */
export function grenzeSatz5(g: Grenze): string {
  return `Keine neuen Aufträge ab ${g.fuenf} % im 5-h-Fenster, Stufe 2 ab ${g.stufe2Fuenf} % im 5-h-Fenster oder ${g.stufe2Woche} % der Woche (${regelName(g)}).`;
}

export interface KontoGrenze { wert: number; quelle: string; projekte: { projekt: string; grenze: Grenze }[] }

/**
 * Grenze für die Anzeige eines Kontos: Ein Konto kann in mehreren Projekten arbeiten. Es zählt die strengste Grenze der
 * Projekte, in denen eine Rolle auf dem Konto läuft (sonst aller laufenden Projekte, sonst der Standard).
 */
export function grenzeFuerKonto(konto: KontoId, sitzungen: Pick<Sitzung, 'projekt' | 'team' | 'grenze'>[]): KontoGrenze {
  const mit = sitzungen.filter((s) => s.team.some((m) => m.konto === konto));
  const je = (mit.length ? mit : sitzungen).map((s) => ({ projekt: s.projekt, grenze: s.grenze ?? GRENZE_STANDARD }));
  if (!je.length) return { wert: GRENZE_STANDARD.fuenf, quelle: `${GRENZE_STANDARD.regel}, kein laufendes Projekt`, projekte: [] };
  const wert = Math.min(...je.map((x) => x.grenze.fuenf));
  const streng = je.filter((x) => x.grenze.fuenf === wert);
  const rest = je.filter((x) => x.grenze.fuenf !== wert);
  const namen = [...new Set(streng.map((x) => regelName(x.grenze)))].join(' bzw. ');
  const quelle = `${namen} für ${streng.map((x) => x.projekt).join(', ')}${rest.length ? `; ${rest.map((x) => `${x.projekt}: ${x.grenze.fuenf} % (${regelName(x.grenze)})`).join(', ')}` : ''}`;
  return { wert, quelle, projekte: je };
}

/** Tempo im 5-h-Fenster aus echten Messwerten der letzten Stunde. Fällt der Wert (neues Fenster), zählt nur der Teil danach. */
export function tempo(punkte: VerlaufPunkt[], jetztSek: number, grenze = GRENZE_STANDARD.fuenf): { proStunde: number; bisGrenzeMin: number | null } | null {
  let ps = punkte.filter((p) => p.fuenf != null && p.t >= jetztSek - 3600 && p.t <= jetztSek);
  for (let i = ps.length - 1; i > 0; i--) if (ps[i].fuenf! < ps[i - 1].fuenf!) { ps = ps.slice(i); break; }
  if (ps.length < 2) return null;
  const a = ps[0], b = ps[ps.length - 1];
  const h = (b.t - a.t) / 3600;
  if (h < 1 / 6) return null; // weniger als 10 Minuten: zu wenig für eine ehrliche Schätzung
  const proStunde = Math.round(((b.fuenf! - a.fuenf!) / h) * 10) / 10;
  const bisGrenzeMin = proStunde > 0 && b.fuenf! < grenze ? Math.round(((grenze - b.fuenf!) / proStunde) * 60) : null;
  return { proStunde, bisGrenzeMin };
}

/** Ehrlicher Satz zur Grenze: Kommt der Neustart des Fensters vor der geschätzten Grenze, wird sie in diesem Fenster nicht erreicht. */
export function grenzeSatz(tp: { proStunde: number; bisGrenzeMin: number | null } | null, resetSek: number | null, jetztSek: number): string {
  if (!tp) return 'keine Schätzung';
  if (tp.bisGrenzeMin == null) return tp.proStunde > 0 ? 'Grenze schon erreicht' : 'keine Schätzung, der Wert steigt nicht';
  if (resetSek != null && resetSek > jetztSek && tp.bisGrenzeMin * 60 > resetSek - jetztSek) return 'wird vor dem Neustart des Fensters nicht erreicht';
  const h = Math.floor(tp.bisGrenzeMin / 60), m = tp.bisGrenzeMin % 60;
  return `etwa ${h ? `${h} h ${m} min` : `${m} min`}, eine Schätzung`;
}

const ZUSTAND_KLAR: Record<string, string> = { working: 'arbeitet jetzt', idle: 'wartet auf den nächsten Auftrag', done: 'wartet auf den nächsten Auftrag', blocked: 'fragt etwas und wartet auf eine Antwort', 'kein-agent': 'läuft nicht mehr',
  'nicht-erreichbar': 'ist nicht erreichbar, Aufträge kommen nicht an', kontingent: 'hat kein Kontingent mehr und kann nicht arbeiten' };
const ZUSTAND_PROBLEM = new Set(['blocked', 'kein-agent', 'nicht-erreichbar', 'kontingent']);
export const KONTO_NAMEN: Record<KontoId, string> = { konto2: 'Claude Konto 2', konto1: 'Claude Konto 1', codex: 'Codex', agy: 'Gemini (Antigravity)', gemini: 'Gemini CLI' };
const zeigName = (n: unknown) => (n === 'pruefer' ? 'Prüfer' : kurz(n, 40));

/** Eine Zeile aus bruecke/ereignisse.jsonl in Klartext. Unbekannte Arten bleiben sichtbar („sonst“), nichts wird erfunden. */
export function ereignisAus(projekt: string, zeile: unknown): Ereignis | null {
  const r = (zeile || {}) as Record<string, unknown>;
  const t = zeitSek(r.zeit);
  if (t == null || typeof r.art !== 'string') return null;
  const task = TASK_ID.test(String(r.task_id ?? '')) ? String(r.task_id) : null;
  const e = (art: EreignisArt, text: string, wer: unknown = null): Ereignis => ({ t, projekt, art, text, wer: wer ? zeigName(wer) : null, task });
  const auftrag = task ? `Auftrag ${task}` : 'Ein Auftrag';
  switch (r.art) {
    case 'anfrage_angenommen': return e('auftrag', `${auftrag} für ${zeigName(r.an)} angenommen`, r.an);
    case 'auftrag_fertig': return r.rueckgabe ? e('auftrag', `${zeigName(r.an)} hat ${task ?? 'den Auftrag'} abgeschlossen, die Rückgabe liegt vor`, r.an)
      : e('problem', `${zeigName(r.an)} hat ${task ?? 'den Auftrag'} ohne Rückgabe beendet (Zustand ${kurz(r.status, 30) || 'unbekannt'})`, r.an);
    case 'auftrag_blockiert':
      if (r.grund === 'kontingent_erschoepft') return e('problem', `${auftrag} für ${zeigName(r.an)} blockiert: Kontingent erschöpft, nichts fertig`, r.an);
      if (r.grund === 'ziel_nicht_erreichbar') return e('problem', `${auftrag} nicht zugestellt: ${zeigName(r.an)} ist nicht erreichbar`, r.an);
      return e('problem', `${auftrag} für ${zeigName(r.an)} blockiert (${kurz(r.grund, 40) || 'ohne Grund'})`, r.an);
    case 'kontingent_erschoepft': {
      const reset = typeof r.reset === 'number' && r.reset > t ? Math.round((r.reset - t) / 3600) : null;
      const konto = KONTO_NAMEN[r.konto as KontoId] ?? kurz(r.konto, 30);
      return e('problem', `Kontingent von ${konto} erschöpft (gemeldet von ${zeigName(r.name)})${reset != null ? `, wieder frei in etwa ${reset} h` : ''}`, r.name);
    }
    case 'rueckgabe': return e('rueckgabe', `Rückgabe zu ${task ?? 'einem Auftrag'} eingesammelt`, r.name);
    case 'commit': return e('commit', `Commit ${kurz(r.commit, 12)} auf dem Branch von ${zeigName(r.name)}`, r.name);
    case 'commit_fehler': return e('problem', `Commit für ${zeigName(r.name)} ging nicht: ${kurz(r.grund)}`, r.name);
    case 'anfrage_abgelehnt': return e('problem', `Auftrag abgelehnt: ${kurz(r.grund)}`);
    case 'anfrage_pausiert': return e('pause', 'Neuer Auftrag zurückgestellt, die Sitzung ist pausiert');
    case 'pause_gesetzt': return e('pause', 'Du hast die Sitzung pausiert. Neue Aufträge warten.', 'Nils');
    case 'pause_aufgehoben': return e('pause', 'Du hast die Sitzung fortgesetzt', 'Nils');
    case 'zustand': {
      const klar = ZUSTAND_KLAR[String(r.status)];
      return e(ZUSTAND_PROBLEM.has(String(r.status)) ? 'problem' : 'sonst', `${zeigName(r.name)} ${klar || `meldet ${kurz(r.status, 30)}`}`, r.name);
    }
    case 'auswertung': return e('sonst', `Projekt ausgewertet (${r.anlass === 'projektende' ? 'Projektende' : r.anlass === 'meilenstein' ? 'Meilenstein' : 'auf Abruf'}), ${Number(r.empfehlungen) || 0} Empfehlungen`);
    case 'fruehwarnung': return e('problem', `Frühwarnung an den Taskmanager: ${kurz(r.text, 200)}`, 'taskmanager');
    case 'lernen_fehler': return e('problem', `Auswertung ging nicht: ${kurz(r.grund)}`);
    case 'meldung': return e('sonst', 'Sammelmeldung an den Taskmanager geschickt', 'taskmanager');
    case 'meldung_fehler': case 'name_fehler': return e('problem', `Brücke: ${kurz(r.grund)}`, r.name);
    case 'name_gesetzt': return e('sonst', `Bereich für ${zeigName(r.name)} benannt`, r.name);
    default: return e('sonst', `Brücke meldet „${kurz(r.art, 40)}“`);
  }
}

/** Stand der Schnittstelle zwischen Server und Oberfläche. Steigt, wenn die Oberfläche neue Endpunkte braucht.
 *  Der Server sendet ihn als Kopf X-Fat-Man-Stand; fehlt er oder weicht er ab, läuft noch ein älterer Server (P1). */
export const API_STAND = 6; // 4: Grenze je Sitzung, Rollenzustände „unerreichbar“ und „kontingent“; 5: Lernen (AP11); 6: Stillstand (Weckruf)
