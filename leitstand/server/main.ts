// Fat Man Leitstand – Server. Läuft in Ubuntu, nur auf 127.0.0.1 (B.8 Sicherheit). Keine Fremdpakete.
//   node server/main.ts            echte Daten (herdr-Sitzung „fatman“, ~/projekte/*-control)
//   FM_DEMO=1 FM_TROCKEN=1 …        Beispieldaten, Teamstart nur als Trockenlauf (Tests, Vorführung)
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_STAND, kurzLage } from '../shared/logik.ts';
import type { Plan, Vorlage } from '../shared/typen.ts';
import { DEMO_PROJEKTE, demoBrett, demoKonten, demoLageVoll, demoLernen, demoLernenAktion, demoPauseSetzen, demoProtokoll, demoRueckgabe, demoVerlauf } from './demo.ts';
import { type LernAktion, lernenAktion, lernenLesen } from './lernen.ts';
import { brett, konten, lage, pauseSetzen, projekte, protokoll, rueckgabe, umgebung, verlauf } from './quellen.ts';
import { starte } from './teamstart.ts';

const PORT = Number(process.env.FM_PORT || 4747);
const HOST = '127.0.0.1';
const DEMO = process.env.FM_DEMO === '1';
const TROCKEN = DEMO || process.env.FM_TROCKEN === '1';
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const ZUSTAND = process.env.FM_ZUSTAND || path.join(os.homedir(), '.local', 'state', 'fat-man');
const u = umgebung();

const TYPEN: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const SICHERHEIT = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'",
};

function json(res: http.ServerResponse, code: number, daten: unknown) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Fat-Man-Stand': String(API_STAND), ...SICHERHEIT });
  res.end(JSON.stringify(daten));
}

/** Schutz gegen fremde Webseiten (DNS-Rebinding, CSRF): nur eigener Host, Schreibzugriffe nur mit eigenem Kopf. */
function erlaubt(req: http.IncomingMessage): boolean {
  const host = req.headers.host || '';
  if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) return false;
  if (req.method !== 'GET' && req.headers['x-fat-man'] !== '1') return false;
  const herkunft = req.headers.origin;
  return !herkunft || herkunft === `http://127.0.0.1:${PORT}` || herkunft === `http://localhost:${PORT}`;
}

async function koerper<T>(req: http.IncomingMessage): Promise<T> {
  let s = '';
  for await (const teil of req) { s += teil; if (s.length > 100000) throw new Error('zu groß'); }
  return JSON.parse(s) as T;
}

const vorlagenDatei = path.join(ZUSTAND, 'vorlagen.json');
function eigeneVorlagen(): Vorlage[] {
  try { return JSON.parse(fs.readFileSync(vorlagenDatei, 'utf8')); } catch { return DEMO ? [{ id: 'eigen-codexlastig', name: 'Codex-lastig', text: 'Eigene Vorlage', eigene: true, rollen: { orchestrator: 0, taskmanager: 1, worker: 3, pruefer: 1, tester: 0 } }] : []; }
}

const holeLage = () => (DEMO ? Promise.resolve(demoLageVoll()) : lage(u));
const holeKonten = () => (DEMO ? Promise.resolve(demoKonten()) : konten(u));

async function api(req: http.IncomingMessage, res: http.ServerResponse, pfad: string) {
  const q = new URL(req.url || '/', `http://${HOST}`).searchParams;
  // Ausbau AP10: nur lesen, Projektnamen geprüft (steuerVon), geschützte Projekte unsichtbar
  if (req.method === 'GET' && pfad === '/api/brett') {
    const b = DEMO ? demoBrett(q.get('projekt') || '') : brett(u, q.get('projekt') || '');
    return b ? json(res, 200, b) : json(res, 404, { fehler: 'Projekt nicht gefunden.' });
  }
  if (req.method === 'GET' && pfad === '/api/rueckgabe') {
    const r = DEMO ? demoRueckgabe(q.get('projekt') || '', q.get('id') || '') : rueckgabe(u, q.get('projekt') || '', q.get('id') || '');
    return r ? json(res, 200, r) : json(res, 404, { fehler: 'Keine Rückgabe gefunden.' });
  }
  if (req.method === 'GET' && pfad === '/api/verlauf') {
    const tage = q.get('tage') === '7' ? 7 : 1;
    return json(res, 200, DEMO ? demoVerlauf(tage) : verlauf(u, tage));
  }
  if (req.method === 'GET' && pfad === '/api/protokoll') {
    const p = q.get('projekt') || null;
    const e = DEMO ? (p && !['csv-tool', 'fm-probe'].includes(p) ? null : demoProtokoll(p)) : protokoll(u, p);
    return e ? json(res, 200, e) : json(res, 404, { fehler: 'Projekt nicht gefunden.' });
  }
  if (req.method === 'POST' && pfad === '/api/pause') {
    const k = await koerper<{ projekt?: unknown; pausiert?: unknown }>(req);
    if (typeof k?.projekt !== 'string' || typeof k.pausiert !== 'boolean') return json(res, 400, { fehler: 'projekt und pausiert fehlen.' });
    const r = DEMO ? demoPauseSetzen(k.projekt, k.pausiert) : pauseSetzen(u, k.projekt, k.pausiert);
    return json(res, r.ok ? 200 : 400, r);
  }
  // AP11 Lernen: lesen frei (eigener Host), schreiben nur mit X-Fat-Man: 1 über fm-auswertung.py (einziger Schreiber des Wissens)
  if (req.method === 'GET' && pfad === '/api/lernen') {
    const p = q.get('projekt') || null;
    const l = DEMO ? demoLernen(p) : lernenLesen(u, ZUSTAND, p);
    return l ? json(res, 200, l) : json(res, 404, { fehler: 'Projekt nicht gefunden.' });
  }
  const LERN_ROUTEN: Record<string, LernAktion['aktion']> = { '/api/lernen/auswerten': 'auswerten', '/api/lernen/entscheiden': 'entscheiden', '/api/lernen/zuruecknehmen': 'zuruecknehmen', '/api/lernen/kalibrierung': 'kalibrierung' };
  if (req.method === 'POST' && LERN_ROUTEN[pfad]) {
    const k = await koerper<Record<string, unknown>>(req);
    if (!k || typeof k !== 'object') return json(res, 400, { fehler: 'Daten fehlen.' });
    const a = { ...k, aktion: LERN_ROUTEN[pfad] } as LernAktion;
    const r = DEMO ? demoLernenAktion(a) : await lernenAktion(u, ZUSTAND, a);
    return json(res, r.ok ? 200 : 400, r);
  }
  if (req.method === 'GET' && pfad === '/api/lage') return json(res, 200, await holeLage());
  // Tray-Starter (AP9): nur lesen, gleiche Schutzregeln wie alle Routen (eigener Host, keine fremde Herkunft).
  if (req.method === 'GET' && pfad === '/api/kurz') return json(res, 200, kurzLage(await holeLage()));
  if (req.method === 'GET' && pfad === '/api/projekte') {
    const l = await holeLage();
    return json(res, 200, DEMO ? DEMO_PROJEKTE : projekte(u, l.sitzungen.map((s) => s.projekt)));
  }
  if (req.method === 'GET' && pfad === '/api/vorlagen') return json(res, 200, eigeneVorlagen());
  if (req.method === 'POST' && pfad === '/api/vorlagen') {
    const v = await koerper<Vorlage>(req);
    if (!v || typeof v.name !== 'string' || !v.name.trim() || v.name.length > 40 || !v.rollen) return json(res, 400, { fehler: 'Name fehlt oder ist zu lang.' });
    const r = v.rollen;
    const neu: Vorlage = { id: `eigen-${Date.now().toString(36)}`, name: v.name.trim(), text: 'Eigene Vorlage', eigene: true,
      rollen: { orchestrator: r.orchestrator ? 1 : 0, taskmanager: 1, worker: Math.min(4, Math.max(1, Number(r.worker) || 1)), pruefer: r.pruefer ? 1 : 0, tester: r.tester ? 1 : 0 } };
    const alle = [...eigeneVorlagen().filter((x) => x.name !== neu.name), neu];
    fs.mkdirSync(ZUSTAND, { recursive: true });
    fs.writeFileSync(vorlagenDatei, JSON.stringify(alle, null, 1));
    return json(res, 200, neu);
  }
  if (req.method === 'POST' && pfad === '/api/sitzungen') {
    const plan = await koerper<Plan>(req);
    const erg = await starte(plan, await holeKonten(), u, TROCKEN);
    return json(res, erg.ok ? 200 : 400, erg);
  }
  if (req.method === 'GET' && pfad === '/api/ereignisse') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', ...SICHERHEIT });
    let letzte = '';
    const senden = async () => {
      try {
        const l = await holeLage();
        const s = JSON.stringify({ ...l, zeit: '' });
        if (s !== letzte) { letzte = s; res.write(`data: ${JSON.stringify(l)}\n\n`); } else res.write(': ruhig\n\n');
      } catch { res.write(': fehler\n\n'); }
    };
    await senden();
    const t = setInterval(senden, 2500);
    req.on('close', () => clearInterval(t));
    return;
  }
  return json(res, 404, { fehler: 'Unbekannt' });
}

function statisch(res: http.ServerResponse, pfad: string) {
  const rel = pfad === '/' ? 'index.html' : decodeURIComponent(pfad).replace(/^\/+/, '');
  const datei = path.resolve(DIST, rel);
  if (!datei.startsWith(DIST + path.sep)) { res.writeHead(403); return res.end(); }
  const ziel = fs.existsSync(datei) && fs.statSync(datei).isFile() ? datei : path.join(DIST, 'index.html');
  if (!fs.existsSync(ziel)) { res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Oberfläche noch nicht gebaut: npm run build'); }
  const unveraenderlich = ziel.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, { 'Content-Type': TYPEN[path.extname(ziel)] || 'application/octet-stream', 'Cache-Control': unveraenderlich ? 'public, max-age=31536000, immutable' : 'no-cache', ...SICHERHEIT });
  fs.createReadStream(ziel).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    if (!erlaubt(req)) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nicht erlaubt'); }
    const pfad = new URL(req.url || '/', `http://${HOST}`).pathname;
    if (pfad.startsWith('/api/')) return await api(req, res, pfad);
    if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
    statisch(res, pfad);
  } catch (e) {
    if (!res.headersSent) json(res, 500, { fehler: String((e as Error).message || e) });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Fat Man Leitstand: http://localhost:${PORT}  (nur ${HOST}${DEMO ? ', Beispieldaten' : ''}${TROCKEN ? ', Teamstart als Trockenlauf' : ''})`);
});
