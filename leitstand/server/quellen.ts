// Lagebild aus herdr (Sitzung „fatman“), den Steuerordnern ~/projekte/<p>-control und den installierten CLIs.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { geschuetzt, konto1Gesperrt } from '../shared/logik.ts';
import type { Frage, Konto, KontoId, Lage, Mitglied, Projekt, RollenArt, RollenZustand, Sitzung } from '../shared/typen.ts';
import { schnappschuss } from './herdr.ts';

const run = promisify(execFile);

export interface Umgebung { heim: string; projekte: string; sitzung: string }
export function umgebung(): Umgebung {
  const heim = process.env.FM_HEIM || os.homedir();
  return { heim, projekte: process.env.FM_PROJEKTE || path.join(heim, 'projekte'), sitzung: process.env.FM_SITZUNG || 'fatman' };
}

function liesJson<T>(p: string): T | null {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) as T; } catch { return null; }
}

const ROLLE_AUS: Record<string, RollenArt> = { orchestrator: 'orchestrator', taskmanager: 'taskmanager', developer: 'worker', reviewer: 'pruefer', tester: 'tester' };
const KONTEN_IDS: KontoId[] = ['konto1', 'konto2', 'codex', 'agy', 'gemini'];

export function zustandAus(herdrStatus: string | undefined): RollenZustand {
  switch (herdrStatus) {
    case 'working': return 'arbeitet';
    case 'blocked': return 'fragt';
    case 'idle': case 'done': return 'wartet';
    case 'kein-agent': case undefined: return 'aus';
    default: return 'unbekannt';
  }
}

interface TeamDatei { projekt: string; erstellt?: string; workspace_id?: string; mitglieder: Record<string, { rolle: string; konto: string; modell: string | null; pane_id?: string }> }
interface StatusDatei { zeit?: string; mitglieder?: Record<string, { status?: string; aktiver_auftrag?: string | null }> }
interface Register { tasks?: { task_id: string; titel?: string; status?: string }[] }

function istFertig(status: string | undefined): boolean {
  return /^(done|fertig|erledigt|pass|abgenommen|integriert)$/i.test(String(status || '').trim());
}

/** Datum aus team.json (z. B. 2026-11-19T14:03:00+0100) in ISO. */
function isoZeit(t: string | undefined): string | null {
  if (!t) return null;
  const d = new Date(t.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function wasPassiert(z: RollenZustand, auftrag: string | null | undefined, titel: string | undefined): string {
  if (z === 'fragt') return 'zeigt eine Frage oder Freigabe und wartet auf eine Antwort';
  if (z === 'aus') return 'läuft nicht (kein Agent im Bereich)';
  if (auftrag) return `${z === 'arbeitet' ? 'arbeitet an' : 'hat'} Auftrag ${auftrag}${titel ? `: ${titel}` : ''}`;
  if (z === 'arbeitet') return 'arbeitet';
  if (z === 'wartet') return 'wartet auf den nächsten Auftrag';
  return 'Zustand unbekannt';
}

export async function sitzungen(u: Umgebung): Promise<{ herdr: boolean; sitzungen: Sitzung[]; fragen: Frage[] }> {
  const snap = await schnappschuss(u.sitzung);
  const agentVon = new Map(snap.agenten.map((a) => [a.pane_id, a]));
  const out: Sitzung[] = [];
  const fragen: Frage[] = [];
  for (const w of snap.arbeitsbereiche) {
    const m = /^fm:(.+)$/.exec(w.label || '');
    if (!m) continue;
    const projekt = m[1];
    const steuer = path.join(u.projekte, `${projekt}-control`);
    const team = liesJson<TeamDatei>(path.join(steuer, 'bruecke', 'team.json'));
    const status = liesJson<StatusDatei>(path.join(steuer, 'bruecke', 'status.json'));
    const reg = liesJson<Register>(path.join(steuer, 'tasks.json'));
    const tasks = reg?.tasks || [];
    const titel = new Map(tasks.map((t) => [t.task_id, t.titel]));
    const mitglieder: Mitglied[] = [];
    for (const [name, mm] of Object.entries(team?.mitglieder || {})) {
      const st = status?.mitglieder?.[name];
      // Brücken-Zustand zuerst (erkennt Start-Dialoge als blocked), sonst herdr direkt
      const z = zustandAus(st?.status || agentVon.get(mm.pane_id)?.agent_status || 'kein-agent');
      const auftrag = st?.aktiver_auftrag || null;
      mitglieder.push({ name, rolle: ROLLE_AUS[mm.rolle] || 'worker', konto: (mm.konto as KontoId) || 'konto1', modell: mm.modell, zustand: z, was: wasPassiert(z, auftrag, auftrag ? titel.get(auftrag) : undefined) });
      if (z === 'fragt') fragen.push({ id: `${projekt}:${name}`, projekt, von: name, text: `${name === 'pruefer' ? 'Prüfer' : name} zeigt eine Frage oder Freigabe und wartet. Antworten im Leitstand folgen mit Etappe U3; bis dahin im Terminal antworten.` });
    }
    // „pausiert“ kommt mit Etappe U5 (Pause/Stopp über die Brücke)
    let zustand: Sitzung['zustand'] = 'laeuft';
    if (mitglieder.length && mitglieder.every((x) => x.zustand === 'aus')) zustand = 'steht';
    else if (mitglieder.some((x) => x.zustand === 'fragt')) zustand = 'wartet';
    out.push({ projekt, seit: isoZeit(team?.erstellt), zustand, fertig: tasks.filter((t) => istFertig(t.status)).length, gesamt: tasks.length, team: mitglieder });
  }
  return { herdr: snap.erreichbar, sitzungen: out, fragen };
}

export function projekte(u: Umgebung, laufend: string[]): Projekt[] {
  let namen: string[] = [];
  try { namen = fs.readdirSync(u.projekte).filter((n) => n.endsWith('-control')).map((n) => n.slice(0, -8)); } catch { /* kein Ordner */ }
  return namen
    .filter((n) => fs.existsSync(path.join(u.projekte, n)) && !geschuetzt(n))
    .map((n) => {
      let zuletzt = 0;
      try { zuletzt = fs.statSync(path.join(u.projekte, `${n}-control`, 'tasks.json')).mtimeMs; } catch { /* leer */ }
      return { n, zuletzt };
    })
    .sort((a, b) => Number(laufend.includes(b.n)) - Number(laufend.includes(a.n)) || b.zuletzt - a.zuletzt)
    .map(({ n, zuletzt }) => ({ name: n, zustand: laufend.includes(n) ? 'läuft gerade' : zuletzt ? `zuletzt am ${new Date(zuletzt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}` : 'noch nicht gestartet' }));
}

/** Neuester Verbrauchsstand je Konto über alle Steuerordner. */
type Stand = { fuenf: number | null; woche: number | null; reset: number | null; wocheReset: number | null; zeit: string };
function verbrauch(u: Umgebung): Partial<Record<KontoId, Stand>> {
  const out: Partial<Record<KontoId, Stand>> = {};
  let ordner: string[] = [];
  try { ordner = fs.readdirSync(u.projekte).filter((n) => n.endsWith('-control')); } catch { return out; }
  for (const o of ordner) {
    for (const k of KONTEN_IDS) {
      const s = liesJson<{ zeit?: string; fuenf_stunden_prozent?: number; woche_prozent?: number; fuenf_stunden_reset?: number; woche_reset?: number }>(path.join(u.projekte, o, 'verbrauch', k, 'aktuell.json'));
      if (!s?.zeit) continue;
      const alt = out[k];
      if (!alt || isoZeit(s.zeit)! > isoZeit(alt.zeit)!) {
        out[k] = abgelaufenEntfernen({ fuenf: s.fuenf_stunden_prozent ?? null, woche: s.woche_prozent ?? null, reset: s.fuenf_stunden_reset ?? null, wocheReset: s.woche_reset ?? null, zeit: s.zeit }, Date.now() / 1000);
      }
    }
  }
  return out;
}

/** Ein abgelaufenes Fenster hat keinen gültigen Stand mehr: dann „noch kein Messwert“ statt eines alten Prozentwerts. */
export function abgelaufenEntfernen<T extends { fuenf: number | null; woche: number | null; reset: number | null; wocheReset: number | null }>(v: T, jetztSek: number): T {
  const r = { ...v };
  if (r.reset != null && r.reset < jetztSek) { r.fuenf = null; r.reset = null; }
  if (r.wocheReset != null && r.wocheReset < jetztSek) r.woche = null;
  return r;
}

async function werkzeug(cmd: string, args: string[], u: Umgebung, timeout = 8000): Promise<{ ok: boolean; out: string }> {
  try {
    const env = { ...process.env, PATH: `${path.join(u.heim, '.local', 'bin')}:${process.env.PATH || ''}` };
    const r = await run(cmd, args, { env, timeout });
    return { ok: true, out: `${r.stdout}${r.stderr}` };
  } catch (e) {
    const x = e as { stdout?: string; stderr?: string };
    return { ok: false, out: `${x.stdout || ''}${x.stderr || ''}` };
  }
}

const CLAUDE_MODELLE = [{ id: 'opus', name: 'Opus' }, { id: 'sonnet', name: 'Sonnet' }, { id: 'haiku', name: 'Haiku' }];

/** Gemini gilt als angemeldet, wenn eine seiner Anmeldedateien existiert. Gelesen wird sie nie. */
export function geminiAngemeldet(heim: string): boolean {
  return ['oauth_creds.json', 'gemini-credentials.json'].some((f) => fs.existsSync(path.join(heim, '.gemini', f)));
}

/** „gemini-3.1-flash-lite“ -> „Gemini 3.1 Flash Lite“, „auto“ -> „Auto (Gemini wählt)“. */
function geminiName(id: string): string {
  if (id === 'auto') return 'Auto (Gemini wählt)';
  return id.split('-').map((t) => (t === 'gemini' ? 'Gemini' : /^\d/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1))).join(' ');
}

/** Modellliste aus `gemini models --output-format json` (installierte CLI). Unbrauchbares wird verworfen. */
export function geminiModelleAus(text: string): { id: string; name: string }[] {
  // stdout und stderr kommen zusammen an: das erste „[ … ]“-Stück suchen, das gültiges JSON ist (wenige Versuche)
  let liste: unknown = null;
  let versuche = 0;
  for (let start = text.indexOf('['); start >= 0 && liste === null && versuche < 400; start = text.indexOf('[', start + 1)) {
    for (let ende = text.lastIndexOf(']'); ende > start && liste === null && versuche < 400; ende = text.lastIndexOf(']', ende - 1)) {
      versuche++;
      try { liste = JSON.parse(text.slice(start, ende + 1)); } catch { /* weiter suchen */ }
    }
  }
  if (!Array.isArray(liste)) return [];
  const ids = (liste as { id?: unknown; modelId?: unknown }[]).map((m) => String(m?.id ?? m?.modelId ?? '')).filter((id) => /^[A-Za-z0-9._-]{1,40}$/.test(id));
  return [...new Set(ids)].slice(0, 10).map((id) => ({ id, name: geminiName(id) }));
}

let geminiCache: { zeit: number; liste: { id: string; name: string }[] } | null = null;
async function geminiModelle(bin: string, u: Umgebung) {
  if (geminiCache && geminiCache.liste.length && Date.now() - geminiCache.zeit < 10 * 60000) return geminiCache.liste;
  const r = await werkzeug(bin, ['models', '--output-format', 'json'], u);
  geminiCache = { zeit: Date.now(), liste: r.ok ? geminiModelleAus(r.out) : [] };
  return geminiCache.liste;
}

/** Antigravity (agy) gilt als angemeldet, wenn seine Token-Datei existiert. Gelesen wird sie nie. */
export function agyAngemeldet(heim: string): boolean {
  return fs.existsSync(path.join(heim, '.gemini', 'antigravity-cli', 'antigravity-oauth-token'));
}

/** Modellliste aus `agy models` (Zeilen „id<Tab>Anzeigename“, davor ggf. „Fetching available models...“). */
export function agyModelleAus(text: string): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  for (const zeile of text.split(/\r?\n/)) {
    const m = /^([A-Za-z0-9._-]{1,40})\t+(.{1,60})$/.exec(zeile.trim());
    if (m && !out.some((x) => x.id === m[1])) out.push({ id: m[1], name: m[2].trim() });
  }
  return out.slice(0, 12);
}

let agyCache: { zeit: number; liste: { id: string; name: string }[] } | null = null;
async function agyModelle(bin: string, u: Umgebung) {
  if (agyCache && agyCache.liste.length && Date.now() - agyCache.zeit < 10 * 60000) return agyCache.liste;
  const r = await werkzeug(bin, ['models'], u, 30000);
  agyCache = { zeit: Date.now(), liste: r.ok ? agyModelleAus(r.out) : [] };
  return agyCache.liste;
}

let kontenCache: { zeit: number; daten: Omit<Konto, 'fuenfStunden' | 'woche' | 'fuenfReset' | 'geschaetzt'>[] } | null = null;

/** Installierte und angemeldete Programme; Anmeldedaten werden nie gelesen, nur ihr Vorhandensein geprüft. */
async function kontenErkennen(u: Umgebung) {
  if (kontenCache && Date.now() - kontenCache.zeit < 60000) return kontenCache.daten;
  const bin = path.join(u.heim, '.local', 'bin');
  const hatClaude = fs.existsSync(path.join(bin, 'claude'));
  const angemeldet = (ordner: string) => fs.existsSync(path.join(u.heim, ordner, '.credentials.json'));
  const k2 = hatClaude && angemeldet('.claude-konto2');
  const k1 = hatClaude && angemeldet('.claude');
  let codexBereit = false;
  let codexModelle: { id: string; name: string }[] = [];
  if (fs.existsSync(path.join(bin, 'codex'))) {
    const st = await werkzeug(path.join(bin, 'codex'), ['login', 'status'], u);
    codexBereit = st.ok && /logged in/i.test(st.out);
    const cache = liesJson<{ models?: { slug: string; display_name?: string; visibility?: string; priority?: number }[] }>(path.join(u.heim, '.codex', 'models_cache.json'));
    codexModelle = (cache?.models || []).filter((m) => m.visibility === 'list').sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99)).slice(0, 8)
      .map((m) => ({ id: m.slug, name: m.display_name || m.slug }));
  }
  const hatGemini = fs.existsSync(path.join(bin, 'gemini'));
  const geminiAn = hatGemini && geminiAngemeldet(u.heim);
  const geminiListe = geminiAn ? await geminiModelle(path.join(bin, 'gemini'), u) : [];
  const hatAgy = fs.existsSync(path.join(bin, 'agy'));
  const agyAn = hatAgy && agyAngemeldet(u.heim);
  const agyListe = agyAn ? await agyModelle(path.join(bin, 'agy'), u) : [];
  const gesperrt = konto1Gesperrt(new Date());
  const agyKonto = { id: 'agy' as const, name: 'Gemini (Antigravity)', kurz: 'Gemini', anbieter: 'gemini' as const, bereit: agyAn && agyListe.length > 0,
    grund: !hatAgy ? 'Nicht installiert (optional)' : !agyAn ? 'Nicht angemeldet' : agyListe.length ? undefined : 'Keine Modellliste – Konto berechtigt?',
    anmelden: hatAgy && !agyAn, anleitung: 'Doppelklick auf werkzeuge\\agy-anmelden.cmd', modelle: agyListe };
  const geminiKonto = { id: 'gemini' as const, name: 'Gemini CLI', kurz: 'Gemini', anbieter: 'gemini' as const, bereit: geminiAn && geminiListe.length > 0,
    grund: !hatGemini ? 'Nicht installiert (optional)' : !geminiAn ? 'Google-Anmeldung für private Konten eingestellt' : geminiListe.length ? undefined : 'Keine Modellliste gefunden',
    anmelden: false, modelle: geminiListe };
  const daten = [
    { id: 'konto2' as const, name: 'Claude Konto 2', kurz: 'K2', anbieter: 'claude' as const, bereit: k2, grund: k2 ? undefined : hatClaude ? 'Nicht angemeldet' : 'Claude Code nicht installiert', anmelden: !k2 && hatClaude, modelle: CLAUDE_MODELLE },
    { id: 'codex' as const, name: 'Codex', kurz: 'Codex', anbieter: 'codex' as const, bereit: codexBereit && codexModelle.length > 0, grund: codexBereit ? (codexModelle.length ? undefined : 'Keine Modellliste gefunden') : 'Nicht angemeldet', anmelden: !codexBereit, modelle: codexModelle },
    { id: 'konto1' as const, name: 'Claude Konto 1', kurz: 'K1', anbieter: 'claude' as const, bereit: k1 && !gesperrt, grund: gesperrt ? 'Gesperrt bis 23.11. – gehört Little Boy/JUB' : k1 ? undefined : 'Nicht angemeldet', anmelden: !gesperrt && !k1, modelle: CLAUDE_MODELLE },
    // Gemini läuft über Antigravity; die Gemini CLI erscheint nur, wenn sie wirklich nutzbar ist (nicht zweimal „Gemini“)
    agyKonto,
    ...(geminiKonto.bereit ? [geminiKonto] : []),
  ];
  kontenCache = { zeit: Date.now(), daten };
  return daten;
}

export async function konten(u: Umgebung): Promise<Konto[]> {
  const v = verbrauch(u);
  return (await kontenErkennen(u)).map((k) => ({
    ...k, fuenfStunden: v[k.id]?.fuenf ?? null, woche: v[k.id]?.woche ?? null, fuenfReset: v[k.id]?.reset ?? null, geschaetzt: false,
  }));
}

export async function lage(u: Umgebung): Promise<Lage> {
  const [s, k] = await Promise.all([sitzungen(u), konten(u)]);
  return { zeit: new Date().toISOString(), herdr: s.herdr, demo: false, sitzungen: s.sitzungen, fragen: s.fragen, konten: k };
}
