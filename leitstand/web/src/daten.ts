import { useEffect, useState } from 'react';
import type { Lage } from '../../shared/typen.ts';

export async function hole<T>(pfad: string): Promise<T> {
  const r = await fetch(pfad, { headers: { Accept: 'application/json' } });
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

export function useJetzt(ms = 30000): Date {
  const [jetzt, setJetzt] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setJetzt(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return jetzt;
}
