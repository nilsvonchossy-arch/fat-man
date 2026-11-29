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
