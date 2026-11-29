import { useEffect, useState } from 'react';
import { Assistent } from './Assistent.tsx';
import { Icon, IconSprite, Marke } from './bausteine.tsx';
import { Brett } from './Brett.tsx';
import { teile, useJetzt, useLage, useServerAlt } from './daten.ts';
import { Hilfe } from './Hilfe.tsx';
import { Kontingente } from './Kontingente.tsx';
import { Lernen } from './Lernen.tsx';
import { Protokolle } from './Protokolle.tsx';
import { Start } from './Start.tsx';

type Thema = 'light' | 'dark';
function startThema(): Thema {
  const p = new URLSearchParams(location.search).get('theme');
  if (p === 'light' || p === 'dark') return p;
  try { const t = localStorage.getItem('fm-thema'); if (t === 'light' || t === 'dark') return t; } catch { /* privat */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function useHash(): string {
  const [h, setH] = useState(location.hash || '#start');
  useEffect(() => { const f = () => setH(location.hash || '#start'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
}

const BEREICHE: { id: string; name: string }[] = [
  { id: 'start', name: 'Übersicht' }, { id: 'brett', name: 'Auftragsbrett' }, { id: 'kontingente', name: 'Kontingente' },
  { id: 'protokolle', name: 'Protokolle' }, { id: 'lernen', name: 'Lernen' }, { id: 'hilfe', name: 'Hilfe' },
];

export function App() {
  const [thema, setThema] = useState<Thema>(startThema);
  const hash = useHash();
  const { lage, verbunden } = useLage();
  const serverAlt = useServerAlt();
  const jetzt = useJetzt();
  const teil = teile(hash);
  const m = /^#neu\/(\d)/.exec(hash);
  const schritt = m ? Math.min(6, Math.max(1, Number(m[1]))) : 0;
  const bereich = schritt ? 'neu' : BEREICHE.some((b) => b.id === teil[0]) ? teil[0] : 'start';

  useEffect(() => {
    document.documentElement.dataset.theme = thema;
    try { localStorage.setItem('fm-thema', thema); } catch { /* privat */ }
  }, [thema]);
  useEffect(() => { if (bereich === 'start') document.title = 'Übersicht – Fat Man'; window.scrollTo(0, 0); }, [bereich, teil[1]]);

  const nav = (klasse: string) => (
    <nav className={klasse} aria-label="Bereiche">
      {BEREICHE.map((b) => <a key={b.id} href={`#${b.id}`} aria-current={bereich === b.id ? 'page' : undefined}>{b.name}</a>)}
    </nav>
  );

  return (
    <>
      <IconSprite />
      <a className="sprung" href="#inhalt">Zum Inhalt springen</a>
      <header className="rail">
        <a className="brand" href="#start" aria-label="Fat Man, zur Übersicht"><Marke />Fat Man</a>
        {nav('nav')}
        <div className="rail-end">
          <button className="btn btn-quiet btn-icon" onClick={() => setThema(thema === 'dark' ? 'light' : 'dark')} aria-label={thema === 'dark' ? 'Helles Thema' : 'Dunkles Thema'}>
            <Icon n={thema === 'dark' ? 'sun' : 'moon'} />
          </button>
          {!schritt ? <a className="btn btn-primary" href="#neu/1"><Icon n="plus" /><span className="nur-breit">Neue Sitzung</span><span className="sr nur-schmal-sr">Neue Sitzung</span></a> : null}
        </div>
      </header>
      {!schritt ? nav('nav-schmal') : null}
      <main id="inhalt" tabIndex={-1}>
        {serverAlt ? (
          <p className="hinweis-alt" role="alert"><Icon n="warn" />
            <span>Der Leitstand-Server läuft noch in einer älteren Fassung als diese Seite. Deshalb fehlen manche Bereiche oder zeigen „nicht erreichbar“. Starte den Leitstand neu: Server-Fenster schließen, dann über das Tray oder <code>werkzeuge\leitstand.cmd</code> wieder starten.</span>
          </p>
        ) : null}
        {schritt ? <Assistent schritt={schritt} konten={lage?.konten || []} />
          : bereich === 'brett' ? <Brett lage={lage} teil={teil} />
          : bereich === 'kontingente' ? <Kontingente lage={lage} teil={teil} jetzt={jetzt} />
          : bereich === 'protokolle' ? <Protokolle lage={lage} teil={teil} jetzt={jetzt} />
          : bereich === 'lernen' ? <Lernen lage={lage} teil={teil} />
          : bereich === 'hilfe' ? <Hilfe />
          : <Start lage={lage} verbunden={verbunden} jetzt={jetzt} teil={teil} />}
      </main>
    </>
  );
}
