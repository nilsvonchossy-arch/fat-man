// Reine Logik ohne Ein-/Ausgabe: von Server und Oberfläche genutzt, mit Vitest geprüft.
import type { Konto, KontoId, Lage, Plan, RollenArt, Rollenzahl, SitzungsZustand, Vorlage, Zuordnung } from './typen.ts';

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
  const pa = ANBIETER_VON[plan.zuordnung[pr.key].konto];
  const andere = wk.some((w) => plan.zuordnung[w.key] && ANBIETER_VON[plan.zuordnung[w.key].konto] !== pa);
  return andere ? null : 'Prüfer und alle Worker arbeiten beim selben Anbieter. Besser: Prüfer oder einen Worker auf den anderen Anbieter legen, damit unabhängig geprüft wird.';
}

/** Grobe Startwerte: Prozent des 5-h-Fensters pro Stunde und Rolle. Werden mit Messungen ersetzt. */
export function verbrauchProStunde(konto: KontoId, modell: string): number {
  const m = modell.toLowerCase();
  if (ANBIETER_VON[konto] === 'claude') return m.includes('opus') ? 9 : m.includes('haiku') ? 1.5 : 4;
  if (konto === 'codex') return m.includes('luna') || m.includes('mini') ? 2.5 : 5;
  // Gemini: noch kein Messwert -> unbekannt = vorsichtig, also eher zu hoch als zu niedrig
  if (verbrauchUnbekannt(konto)) return m.includes('lite') || m.endsWith('-low') ? 5 : m.includes('flash') ? 7 : 10;
  return 4;
}

export function schaetzung(plan: Pick<Plan, 'rollen' | 'zuordnung'>): Partial<Record<KontoId, number>> {
  const je: Partial<Record<KontoId, number>> = {};
  for (const inst of instanzen(plan.rollen)) {
    const z = plan.zuordnung[inst.key];
    if (!z) continue;
    je[z.konto] = (je[z.konto] || 0) + verbrauchProStunde(z.konto, z.modell);
  }
  return je;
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
}

export function kurzLage(lage: Pick<Lage, 'zeit' | 'sitzungen' | 'herdr'>): KurzLage {
  const a = ampel(lage);
  const mit = (z: SitzungsZustand) => lage.sitzungen.filter((s) => s.zustand === z).map((s) => s.projekt);
  return {
    zeit: lage.zeit, farbe: a.farbe, titel: a.titel, text: a.text,
    wartet: mit('wartet'), steht: mit('steht'),
    sitzungen: lage.sitzungen.map((s) => ({ projekt: s.projekt, zustand: s.zustand })),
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
