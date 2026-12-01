// Startet ein Team aus dem Assistenten über die vorhandenen Fat-Man-Werkzeuge:
//   neues Projekt: werkzeuge/wsl/neues-projekt.sh <name> <art>
//   Team:          werkzeuge/team-start-wsl.ps1 (über powershell.exe, Windows-Interop aus Ubuntu)
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { planZuArgs, pruefePlan } from '../shared/logik.ts';
import type { Konto, Plan, StartErgebnis } from '../shared/typen.ts';
import type { Umgebung } from './quellen.ts';

const run = promisify(execFile);
export const FAT_MAN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Umgebung ohne geerbte Claude-/Codex-Variablen (Falle B.6). */
function saubereUmgebung(u: Umgebung): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC_|CODEX_|HERDR_|MCP_)|^AI_AGENT$/.test(k)) env[k] = v;
  env.PATH = `${path.join(u.heim, '.local', 'bin')}:${env.PATH || ''}`;
  return env;
}

async function aufruf(cmd: string, args: string[], env: NodeJS.ProcessEnv, timeout: number): Promise<{ ok: boolean; out: string }> {
  try {
    const r = await run(cmd, args, { env, timeout, maxBuffer: 4 << 20 });
    return { ok: true, out: `${r.stdout}${r.stderr}` };
  } catch (e) {
    const x = e as { stdout?: string; stderr?: string; message?: string };
    return { ok: false, out: `${x.stdout || ''}${x.stderr || ''}${x.message ? `\n${x.message}` : ''}` };
  }
}

/**
 * Projektregel P-000 mit den Grenzen aus dem Assistenten. Die Rollen folgen der CLAUDE.md des Projekts (sonst
 * Grundregel 16 mit 70 %); so gelten die gewählten Grenzen wirklich (Vorgabe Nils 01.12.2026: 5-h-Fenster bis 100 %,
 * Woche bis 97 %). Der Wortlaut ist so gebaut, dass grenzeAusRegeln (TypeScript) und grenze_aus_regeln (Python)
 * fuenf = stufe2Fuenf = grenze5 und stufe2Woche = grenzeWoche lesen.
 */
export function grenzRegelZeile(grenze5: number, grenzeWoche: number, datum: string): string {
  return `- **P-000 Kontingent (Leitstand, ${datum}):** Keine neuen Aufträge an Rollen eines Kontos ab ${grenze5} % im 5-Stunden-Fenster; `
    + `Stufe 2 ab ${grenze5} % im 5-Stunden-Fenster oder ab ${grenzeWoche} % im Wochenfenster auf allen Konten mit Rollen. `
    + 'Ersetzt die Schwellen aus Grundregel 16 für dieses Projekt. Laufende Arbeit wird nicht abgebrochen.';
}

/** Setzt P-000 in eine CLAUDE.md: vorhandene P-000 ersetzen, sonst in den Abschnitt „Projektspezifische Regeln“, sonst anhängen. */
export function grenzRegelSetzen(text: string, zeile: string): string {
  const z = text.split(/\r?\n/);
  const alt = z.findIndex((x) => /^\s*[-*]\s+\**P-000\b/.test(x));
  if (alt >= 0) { z[alt] = zeile; return z.join('\n'); }
  const kopf = z.findIndex((x) => /^#{1,6}\s+.*projekt.*regel/i.test(x));
  if (kopf < 0) return `${text.replace(/\s*$/, '')}\n\n## Projektspezifische Regeln\n${zeile}\n`;
  const platzhalter = z.findIndex((x, i) => i > kopf && /^\s*-\s*\(noch keine\)\s*$/i.test(x));
  const naechsterKopf = z.findIndex((x, i) => i > kopf && /^#{1,6}\s/.test(x));
  if (platzhalter > kopf && (naechsterKopf < 0 || platzhalter < naechsterKopf)) z[platzhalter] = zeile;
  else z.splice(kopf + 1, 0, zeile);
  return z.join('\n');
}

let laeuft = false;

export async function starte(plan: Plan, konten: Konto[], u: Umgebung, trocken: boolean): Promise<StartErgebnis> {
  const fehler = pruefePlan(plan, konten);
  if (fehler.length) return { ok: false, trocken, schritte: [], ausgabe: '', fehler: fehler.join(' ') };
  if (laeuft) return { ok: false, trocken, schritte: [], ausgabe: '', fehler: 'Es startet gerade schon ein Team. Bitte kurz warten.' };
  laeuft = true;
  const schritte: string[] = [];
  let ausgabe = '';
  try {
    const env = saubereUmgebung(u);
    const steuer = path.join(u.projekte, `${plan.projekt}-control`);
    if (plan.neu) {
      if (fs.existsSync(steuer)) return { ok: false, trocken, schritte, ausgabe, fehler: `Das Projekt ${plan.projekt} gibt es schon. Wähle es oben aus der Liste.` };
      schritte.push(`Projekt ${plan.projekt} (${plan.art}) anlegen`);
      if (!trocken) {
        const r = await aufruf('bash', [path.join(FAT_MAN, 'werkzeuge', 'wsl', 'neues-projekt.sh'), plan.projekt, plan.art], env, 120000);
        ausgabe += r.out;
        if (!r.ok) return { ok: false, trocken, schritte, ausgabe, fehler: 'Projekt anlegen fehlgeschlagen.' };
      }
    } else if (!fs.existsSync(steuer)) {
      return { ok: false, trocken, schritte, ausgabe, fehler: `Steuerordner fehlt: ${steuer}` };
    }
    // Grenzen als Projektregel P-000 in die CLAUDE.md, bevor die Rollen starten und sie lesen
    const regel = grenzRegelZeile(plan.grenze5, plan.grenzeWoche, new Date().toISOString().slice(0, 10));
    const claudeMd = path.join(u.projekte, plan.projekt, 'CLAUDE.md');
    if (trocken) schritte.push(`Projektregel P-000 würde gesetzt: ${plan.grenze5} % im 5-h-Fenster, ${plan.grenzeWoche} % der Woche`);
    else if (fs.existsSync(claudeMd)) {
      fs.writeFileSync(claudeMd, grenzRegelSetzen(fs.readFileSync(claudeMd, 'utf8'), regel));
      schritte.push(`Projektregel P-000 gesetzt (CLAUDE.md): ${plan.grenze5} % im 5-h-Fenster, ${plan.grenzeWoche} % der Woche`);
    } else schritte.push('CLAUDE.md des Projekts fehlt: Projektregel P-000 nicht gesetzt, es gilt Grundregel 16');
    const ps1 = (await aufruf('wslpath', ['-w', path.join(FAT_MAN, 'werkzeuge', 'team-start-wsl.ps1')], env, 5000)).out.trim();
    const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps1, ...planZuArgs(plan)];
    // Ein neues Projekt existiert im Trockenlauf noch nicht: dann nur die Argumente zeigen
    if (trocken && plan.neu) {
      schritte.push('Team starten (Trockenlauf): team-start-wsl.ps1 ' + planZuArgs(plan).join(' '));
      return { ok: true, trocken, schritte, ausgabe };
    }
    if (trocken) args.push('-NurAnzeigen');
    schritte.push(`Team starten: team-start-wsl.ps1 ${planZuArgs(plan).join(' ')}${trocken ? ' -NurAnzeigen' : ''}`);
    const r = await aufruf('powershell.exe', args, env, 180000);
    ausgabe += r.out.replace(/\r/g, '');
    if (!r.ok) return { ok: false, trocken, schritte, ausgabe, fehler: 'Teamstart fehlgeschlagen.' };
    if (!trocken) {
      // Grenzen für den Kontingentwächter (AP2 liest sie; bis dahin Information für den Taskmanager)
      fs.writeFileSync(path.join(steuer, 'grenzen.json'), JSON.stringify({
        quelle: 'leitstand', zeit: new Date().toISOString(), keine_neuen_auftraege_ab_fuenf_stunden_prozent: plan.grenze5,
        stufe2_ab_woche_prozent: plan.grenzeWoche, telegram: plan.telegram,
      }, null, 1));
      schritte.push('Grenzen gespeichert: grenzen.json');
      // AP11: Mit welchem Startvorschlag das Team startete; die Auswertung misst daran die Wirkung der Änderungen
      if (plan.startvorschlag) {
        fs.writeFileSync(path.join(steuer, 'lernen-start.json'), JSON.stringify({ startvorschlag: plan.startvorschlag, zeit: new Date().toISOString() }, null, 1));
        schritte.push('Startvorschlag aus der Auswertung vermerkt: lernen-start.json');
      }
    } else if (plan.startvorschlag) {
      schritte.push(`Startvorschlag ${plan.startvorschlag} würde vermerkt (lernen-start.json)`);
    }
    return { ok: true, trocken, schritte, ausgabe };
  } finally {
    laeuft = false;
  }
}
