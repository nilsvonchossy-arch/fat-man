// Kleiner Client für den herdr-Socket (JSON-Zeilen), wie werkzeuge/wsl/fm_herdr.py.
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

let zaehler = 0;

export function socketPfad(sitzung: string): string {
  return path.join(os.homedir(), '.config', 'herdr', 'sessions', sitzung, 'herdr.sock');
}

export function rufe<T = Record<string, unknown>>(method: string, params: object = {}, sitzung = 'fatman', timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const s = net.createConnection(socketPfad(sitzung));
    let puffer = '';
    const t = setTimeout(() => { s.destroy(); reject(new Error(`herdr ${method}: Zeitüberschreitung`)); }, timeoutMs);
    s.on('connect', () => s.write(JSON.stringify({ id: `fl${++zaehler}`, method, params }) + '\n'));
    s.on('data', (d) => {
      puffer += d.toString('utf8');
      if (!puffer.endsWith('\n')) return;
      clearTimeout(t);
      s.end();
      try {
        const a = JSON.parse(puffer);
        if (a.error) reject(new Error(`herdr ${method}: ${a.error.code || ''} ${a.error.message || ''}`.trim()));
        else resolve((a.result || {}) as T);
      } catch (e) { reject(e); }
    });
    s.on('error', (e) => { clearTimeout(t); reject(e); });
  });
}

export interface HerdrArbeitsbereich { workspace_id: string; label?: string }
export interface HerdrAgent { pane_id?: string; name?: string; agent?: string; agent_status?: string }

export async function schnappschuss(sitzung: string): Promise<{ erreichbar: boolean; arbeitsbereiche: HerdrArbeitsbereich[]; agenten: HerdrAgent[] }> {
  try {
    const [w, a] = await Promise.all([
      rufe<{ workspaces?: HerdrArbeitsbereich[] }>('workspace.list', {}, sitzung),
      rufe<{ agents?: HerdrAgent[] }>('agent.list', {}, sitzung),
    ]);
    return { erreichbar: true, arbeitsbereiche: w.workspaces || [], agenten: a.agents || [] };
  } catch {
    return { erreichbar: false, arbeitsbereiche: [], agenten: [] };
  }
}
