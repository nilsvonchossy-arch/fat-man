import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Konto, RollenArt, RollenZustand } from '../../shared/typen.ts';
import { GRENZE_STANDARD, resetText, verbrauchUnbekannt } from '../../shared/logik.ts';
import { BEGRIFFE, ROLLEN, ZUSTAND_TEXT } from './texte.ts';

export function Icon({ n }: { n: string }) {
  return <svg className="i" aria-hidden="true"><use href={`#i-${n}`} /></svg>;
}

export function IconSprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
      <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></symbol>
      <symbol id="i-chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></symbol>
      <symbol id="i-left" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></symbol>
      <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" /></symbol>
      <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" /></symbol>
      <symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></symbol>
      <symbol id="i-ask" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 014.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17.2v.1" /></symbol>
      <symbol id="i-pause" viewBox="0 0 24 24"><path d="M9 6v12M15 6v12" /></symbol>
      <symbol id="i-stop" viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2" /></symbol>
      <symbol id="i-term" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M7.5 10l2.5 2-2.5 2M12.5 14.5h4" /></symbol>
      <symbol id="i-bulb" viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.4 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z" /></symbol>
      <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.8v.1" /></symbol>
      <symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" /></symbol>
      <symbol id="i-warn" viewBox="0 0 24 24"><path d="M12 4l9 16H3z" /><path d="M12 10v4.5M12 17.3v.1" /></symbol>
      <symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></symbol>
      <symbol id="i-doc" viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20a.5.5 0 01-.5.5h-10.5a.5.5 0 01-.5-.5V4a.5.5 0 01.5-.5z" /><path d="M14 3.5V8h4M9 12.5h6M9 16h6" /></symbol>
      <symbol id="i-commit" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.5" /><path d="M3 12h5.5M15.5 12H21" /></symbol>
      <symbol id="i-dot" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.5" /></symbol>
    </svg>
  );
}

export function Marke() {
  return (
    <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1" y="1" width="26" height="26" rx="7" fill="var(--ink)" />
      <rect x="6" y="8" width="16" height="5" rx="1.6" fill="var(--r-orch)" />
      <rect x="6" y="15" width="10" height="5" rx="1.6" fill="var(--r-work)" />
      <circle cx="20" cy="17.5" r="2.4" fill="var(--r-test)" />
    </svg>
  );
}

/** Magnetschild: Rolle in ihrer Farbe, runder Knopf = Zustand. Das Signaturelement der Plantafel. */
export function Magnet({ rolle, label, sub, zustand, gross, neu }: { rolle: RollenArt; label?: string; sub?: string; zustand?: RollenZustand; gross?: boolean; neu?: boolean }) {
  const R = ROLLEN[rolle];
  const text = label || R.name;
  const z = zustand ? ZUSTAND_TEXT[zustand] : '';
  return (
    <span className={`mag${gross ? ' mag-lg' : ''}${neu ? ' neu' : ''}`} style={{ '--c': `var(${R.farbe})` } as CSSProperties} data-s={zustand || ''} title={z ? `${text} – ${z}` : text}>
      <span className="knopf" aria-hidden="true" />
      {text}
      {sub ? <span className="sub">{sub}</span> : null}
      {z ? <span className="sr">, {z}</span> : null}
    </span>
  );
}

/** Fachbegriff mit Erklärung zum Antippen (B.9 einsteigerfreundlich). */
export function Begriff({ k, children }: { k: string; children?: ReactNode }) {
  const [offen, setOffen] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  useEffect(() => {
    if (!offen) return;
    const zu = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !knopf.current?.contains(e.target as Node)) setOffen(false); };
    document.addEventListener('click', zu);
    document.addEventListener('keydown', zu);
    return () => { document.removeEventListener('click', zu); document.removeEventListener('keydown', zu); };
  }, [offen]);
  const [titel, text] = BEGRIFFE[k];
  return (
    <>
      <button type="button" ref={knopf} className="term" aria-expanded={offen} onClick={() => {
        const r = knopf.current!.getBoundingClientRect();
        setPos({ left: Math.max(12, Math.min(r.left, innerWidth - 312)), top: r.bottom + 8 });
        setOffen((o) => !o);
      }}>{children || titel}</button>
      {offen ? <span className="pop" role="tooltip" style={pos}><b>{titel}</b>{text}</span> : null}
    </>
  );
}

const umfang = (r: number) => 2 * Math.PI * r;

/** Ring je Konto; die Farbe folgt der Grenze, die für das Konto gilt (rot ab der Grenze, gelb 15 Punkte davor). */
export function Kontingentring({ k, jetzt, grenze = GRENZE_STANDARD.fuenf }: { k: Konto; jetzt: Date; grenze?: number }) {
  if (!k.bereit && k.fuenfStunden == null) {
    return (
      <div className="konto aus" data-konto={k.id}>
        <svg className="ring" viewBox="0 0 92 92" aria-hidden="true">
          <circle className="bg" cx="46" cy="46" r="40" strokeWidth="7" /><circle className="bg" cx="46" cy="46" r="31" strokeWidth="3.5" />
          <g transform="translate(37 36)" fill="none" stroke="var(--text-3)" strokeWidth="1.75" strokeLinecap="round"><rect x="1.5" y="8" width="15" height="11" rx="2.2" /><path d="M5 8V5.5a4 4 0 018 0V8" /></g>
        </svg>
        <b>{k.name}</b><small>{k.grund}</small>
      </div>
    );
  }
  const f = k.fuenfStunden, w = k.woche;
  const o = umfang(40), i = umfang(31);
  const farbe = f == null ? 'var(--text-3)' : f >= grenze ? 'var(--stop)' : f >= grenze - 15 ? 'var(--wait)' : 'var(--ink)';
  const zeilen = [w != null ? `Woche ${Math.round(w)} %` : null, f == null ? (w != null ? '5-h-Fenster ohne Messwert' : verbrauchUnbekannt(k.id) ? 'Verbrauch nicht messbar' : 'noch keine Messwerte') : k.geschaetzt ? 'Werte geschätzt' : resetText(k.fuenfReset, jetzt)].filter(Boolean);
  const unterzeile = zeilen.map((z, i) => <span key={i} className="zeile">{z}</span>);
  return (
    <div className="konto" data-konto={k.id} data-grenze={grenze}>
      <svg className="ring" viewBox="0 0 92 92" role="img" aria-label={`${k.name}: 5-Stunden-Fenster ${f == null ? 'unbekannt' : `${Math.round(f)} Prozent`}, Woche ${w == null ? 'unbekannt' : `${Math.round(w)} Prozent`}`}>
        <g transform="rotate(-90 46 46)">
          <circle className="bg" cx="46" cy="46" r="40" strokeWidth="7" />
          {f != null && f > 0 ? <circle cx="46" cy="46" r="40" strokeWidth="7" stroke={farbe} strokeDasharray={`${(o * Math.min(100, f)) / 100} ${o}`} strokeOpacity={k.geschaetzt ? 0.75 : 1} /> : null}
          <circle className="bg" cx="46" cy="46" r="31" strokeWidth="3.5" />
          {w != null && w > 0 ? <circle cx="46" cy="46" r="31" strokeWidth="3.5" stroke="var(--text-3)" strokeDasharray={`${(i * Math.min(100, w)) / 100} ${i}`} /> : null}
        </g>
        <text className="ring-text" x="46" y="52" textAnchor="middle">{f == null ? '–' : `${Math.round(f)} %`}</text>
      </svg>
      <b>{k.name}</b><small>{unterzeile}</small>
    </div>
  );
}

/** Projektwahl in Brett und Protokoll: eine Form überall (P2). Laufende Projekte tragen einen Punkt; das aktive bleibt immer sichtbar. */
export function ProjektWahl({ namen, laufend, aktiv, href, alle }: { namen: string[]; laufend: string[]; aktiv: string; href: (p: string) => string; alle?: boolean }) {
  const zeige = namen.slice(0, 8);
  if (aktiv && !zeige.includes(aktiv)) zeige.push(aktiv);
  return (
    <div className="seg seg-projekte" role="group" aria-label="Projekt">
      {alle ? <a href={href('')} aria-current={!aktiv ? 'page' : undefined}>Alle Projekte</a> : null}
      {zeige.map((p) => <a key={p} href={href(p)} aria-current={p === aktiv ? 'page' : undefined}>{p}{laufend.includes(p) ? <span className="lauf" aria-label=", läuft" /> : null}</a>)}
    </div>
  );
}

/** Suchfeld für Listen; Escape leert es. */
export function Suche({ wert, setze, label, platzhalter }: { wert: string; setze: (s: string) => void; label: string; platzhalter: string }) {
  return (
    <label className="suche"><span className="sr">{label}</span>
      <input type="search" value={wert} placeholder={platzhalter} onChange={(e) => setze(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setze(''); }} />
    </label>
  );
}
