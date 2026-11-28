import { useEffect, useState } from 'react';
import { Assistent } from './Assistent.tsx';
import { Icon, IconSprite, Marke } from './bausteine.tsx';
import { useJetzt, useLage } from './daten.ts';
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

export function App() {
  const [thema, setThema] = useState<Thema>(startThema);
  const hash = useHash();
  const { lage, verbunden } = useLage();
  const jetzt = useJetzt();
  const m = /^#neu\/(\d)/.exec(hash);
  const schritt = m ? Math.min(6, Math.max(1, Number(m[1]))) : 0;

  useEffect(() => {
    document.documentElement.dataset.theme = thema;
    try { localStorage.setItem('fm-thema', thema); } catch { /* privat */ }
  }, [thema]);
  useEffect(() => { if (!schritt) document.title = 'Übersicht – Fat Man'; window.scrollTo(0, 0); }, [schritt, hash]);

  return (
    <>
      <IconSprite />
      <header className="rail">
        <a className="brand" href="#start" aria-label="Fat Man – zur Übersicht"><Marke />Fat Man</a>
        <nav className="nav" aria-label="Bereiche">
          <a href="#start" aria-current={!schritt ? 'page' : undefined}>Übersicht</a>
          <a href="#start" aria-disabled="true" title="Etappe U2" className="spaeter">Auftragsbrett</a>
          <a href="#start" aria-disabled="true" title="Etappe U2" className="spaeter">Kontingente</a>
          <a href="#start" aria-disabled="true" title="Etappe U5" className="spaeter">Protokolle</a>
        </nav>
        <div className="rail-end">
          <button className="btn btn-quiet btn-icon" onClick={() => setThema(thema === 'dark' ? 'light' : 'dark')} aria-label={thema === 'dark' ? 'Helles Thema' : 'Dunkles Thema'}>
            <Icon n={thema === 'dark' ? 'sun' : 'moon'} />
          </button>
          {!schritt ? <a className="btn btn-primary" href="#neu/1"><Icon n="plus" />Neue Sitzung</a> : null}
        </div>
      </header>
      <main>
        {schritt ? <Assistent schritt={schritt} konten={lage?.konten || []} /> : <Start lage={lage} verbunden={verbunden} jetzt={jetzt} />}
      </main>
    </>
  );
}
