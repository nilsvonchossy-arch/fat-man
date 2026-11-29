import { useEffect, useState } from 'react';
import { API_STAND } from '../../shared/logik.ts';
import type { Lage } from '../../shared/typen.ts';

export async function hole<T>(pfad: string): Promise<T> {
  const r = await fetch(pfad, { headers: { Accept: 'application/json' } });
  merkeStand(r.headers.get('X-Fat-Man-Stand'));
  if (!r.ok) throw new Error(`${pfad}: ${r.status}`);
  return r.json() as Promise<T>;
}

export async function sende<T>(pfad: string, daten: unknown): Promise<{ ok: boolean; daten: T }> {
  const r = await fetch(pfad, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Fat-Man': '1' }, body: JSON.stringify(daten) });
  return { ok: r.ok, daten: (await r.json()) as T };
}

/** Lagebild live per Server-Sent Events; bei Abbruch verbindet der Browser selbst neu. */
export function useLage(): { lage: Lage | null; verbunden: boolean } {
  const [lage, setLage] = useState<Lage | null>(null);
  const [verbunden, setVerbunden] = useState(true);
  useEffect(() => {
    // Fotomodus (?foto): einmal laden statt offener Live-Verbindung, damit Bildschirmfotos fertig werden
    if (new URLSearchParams(location.search).has('foto')) {
      hole<Lage>('/api/lage').then(setLage).catch(() => setVerbunden(false));
      return;
    }
    const q = new EventSource('/api/ereignisse');
    q.onmessage = (e) => { setLage(JSON.parse(e.data)); setVerbunden(true); };
    q.onerror = () => setVerbunden(false);
    return () => q.close();
  }, []);
  return { lage, verbunden };
}

/** Einmal laden und alle `ms` neu laden (0 = nie); vier Zustände: lädt, Fehler, leer/voll entscheidet die Ansicht. */
export function useHole<T>(pfad: string | null, ms = 0): { daten: T | null; fehler: string | null; laedt: boolean; neu: () => void } {
  const [daten, setDaten] = useState<T | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(true);
  const [runde, setRunde] = useState(0);
  useEffect(() => {
    if (!pfad) { setDaten(null); setLaedt(false); return; }
    let aus = false;
    setLaedt(true);
    const laden = () => hole<T>(pfad).then((d) => { if (!aus) { setDaten(d); setFehler(null); } })
      .catch((e: Error) => { if (!aus) setFehler(/: 404$/.test(e.message) ? 'nicht gefunden' : 'nicht erreichbar'); })
      .finally(() => { if (!aus) setLaedt(false); });
    laden();
    const t = ms ? setInterval(laden, ms) : null;
    const sichtbar = () => { if (document.visibilityState === 'visible') laden(); };
    document.addEventListener('visibilitychange', sichtbar);
    return () => { aus = true; if (t) clearInterval(t); document.removeEventListener('visibilitychange', sichtbar); };
  }, [pfad, ms, runde]);
  return { daten, fehler, laedt, neu: () => setRunde((r) => r + 1) };
}

/** Teil der Adresse nach „#bereich/“: Ansicht, Filter und Auswahl stehen in der URL (teilbar, Zurück-Taste geht). */
export function teile(hash: string): string[] {
  return hash.replace(/^#/, '').split('/').map((t) => { try { return decodeURIComponent(t); } catch { return ''; } });
}

export function useJetzt(ms = 30000): Date {
  const [jetzt, setJetzt] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setJetzt(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return jetzt;
}

// P1: Ein Server, der vor einem Update gestartet wurde, sendet keinen oder einen alten Stand-Kopf.
// Die Oberfläche sagt dann klar „Leitstand neu starten“ statt nur „nicht erreichbar“.
let serverAlt = false;
const hoerer = new Set<() => void>();
function merkeStand(stand: string | null) {
  const alt = stand !== String(API_STAND);
  if (alt === serverAlt) return;
  serverAlt = alt;
  for (const f of hoerer) f();
}

export function useServerAlt(): boolean {
  const [alt, setAlt] = useState(serverAlt);
  useEffect(() => {
    const f = () => setAlt(serverAlt);
    hoerer.add(f);
    const pruefe = () => { fetch('/api/kurz', { headers: { Accept: 'application/json' } }).then((r) => merkeStand(r.headers.get('X-Fat-Man-Stand'))).catch(() => {}); };
    pruefe();
    const t = setInterval(pruefe, 60000);
    return () => { hoerer.delete(f); clearInterval(t); };
  }, []);
  return alt;
}
