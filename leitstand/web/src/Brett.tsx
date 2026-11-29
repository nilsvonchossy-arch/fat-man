// Auftragsbrett (Etappe U2): das Register eines Projekts als Spalten. Nur lesen; schreiben darf allein der Taskmanager.
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import type { Brett as BrettT, BrettAuftrag, Lage, Projekt, RollenArt, Rueckgabe } from '../../shared/typen.ts';
import { Begriff, Icon, Magnet, ProjektWahl, Suche } from './bausteine.tsx';
import { useHole } from './daten.ts';
import { anzeigeName, SPALTEN } from './texte.ts';

export function rolleAusName(name: string | null): RollenArt | null {
  if (!name) return null;
  if (/^worker/.test(name) || name === 'developer') return 'worker';
  if (name === 'pruefer' || name === 'reviewer') return 'pruefer';
  if (name === 'tester') return 'tester';
  if (name === 'taskmanager') return 'taskmanager';
  if (name === 'orchestrator') return 'orchestrator';
  return null;
}

const zeitText = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '');

function Zettel({ a, projekt, aktiv }: { a: BrettAuftrag; projekt: string; aktiv: boolean }) {
  const rolle = rolleAusName(a.an);
  const ziel = `#brett/${encodeURIComponent(projekt)}/${encodeURIComponent(a.id)}`;
  return (
    <li className="zettel" data-spalte={a.spalte} data-aktiv={aktiv}>
      <div className="zettel-kopf"><span className="zettel-id">{a.id}</span></div>
      <p className="zettel-titel">{a.titel}</p>
      {a.spalte === 'blockiert' ? <p className="zettel-status">{a.status}</p> : null}
      <div className="zettel-fuss">
        {rolle ? <Magnet rolle={rolle} label={anzeigeName(a.an || '')} /> : a.an ? <span className="zettel-an">{a.an}</span> : <span className="zettel-an leise">noch niemand</span>}
        {a.commit ? <code className="zettel-commit" title="Commit">{a.commit.slice(0, 7)}</code> : null}
        {a.rueckgabe ? <a className="zettel-link" href={ziel} aria-current={aktiv ? 'true' : undefined}>Rückgabe lesen</a> : null}
      </div>
    </li>
  );
}

/** Rückgaben sind Markdown. Sicher dargestellt ohne HTML: Überschriften, Aufzählungen, Absätze; alles andere als Text. */
function MarkdownLeicht({ text }: { text: string }) {
  const bloecke: ReactElement[] = [];
  let liste: string[] = [];
  const listeZu = () => { if (liste.length) { bloecke.push(<ul key={`l${bloecke.length}`}>{liste.map((x, i) => <li key={i}>{x}</li>)}</ul>); liste = []; } };
  for (const zeile of text.split(/\r?\n/)) {
    const m = /^(#{1,4})\s+(.*)$/.exec(zeile);
    if (m) { listeZu(); bloecke.push(m[1].length <= 1 ? <h3 key={bloecke.length}>{m[2]}</h3> : <h4 key={bloecke.length}>{m[2]}</h4>); continue; }
    const p = /^\s*[-*]\s+(.*)$/.exec(zeile);
    if (p) { liste.push(p[1]); continue; }
    listeZu();
    if (zeile.trim()) bloecke.push(<p key={bloecke.length}>{zeile}</p>);
  }
  listeZu();
  return <>{bloecke}</>;
}

function RueckgabePanel({ projekt, id }: { projekt: string; id: string }) {
  const { daten, fehler, laedt } = useHole<Rueckgabe>(`/api/rueckgabe?projekt=${encodeURIComponent(projekt)}&id=${encodeURIComponent(id)}`);
  return (
    <aside className="panel rueck" aria-labelledby="rueck-t">
      <div className="panel-head">
        <h2 id="rueck-t">Rückgabe {id}</h2>
        <a className="btn btn-quiet btn-icon" href={`#brett/${encodeURIComponent(projekt)}`} aria-label="Rückgabe schließen"><Icon n="x" /></a>
      </div>
      {laedt && !daten ? <div className="skelett-text"><span /><span /><span /></div>
        : fehler ? <p className="zustand-fehler">Für {id} liegt keine <Begriff k="rueckgabe">Rückgabe</Begriff> vor.</p>
        : daten ? (
          <>
            <p className="rueck-meta">Eingesammelt von der <Begriff k="bruecke">Brücke</Begriff>{daten.stand ? `, Stand ${zeitText(daten.stand)} Uhr` : ''}</p>
            <div className="rueck-text"><MarkdownLeicht text={daten.text} /></div>
            {daten.gekuerzt ? <p className="rueck-meta">Gekürzt auf 100 000 Zeichen. Die ganze Datei liegt im Steuerordner unter rueckgaben/{id}.md.</p> : null}
          </>
        ) : null}
    </aside>
  );
}

export function Brett({ lage, teil }: { lage: Lage | null; teil: string[] }) {
  const projekte = useHole<Projekt[]>('/api/projekte', 30000);
  const laufend = lage?.sitzungen.map((s) => s.projekt) || [];
  const liste = projekte.daten?.map((p) => p.name) || laufend;
  const projekt = teil[1] || laufend[0] || liste[0] || '';
  const auswahl = teil[2] || '';
  const [suche, setSuche] = useState('');
  const q = suche.trim().toLowerCase();
  const passt = (a: BrettAuftrag) => !q || `${a.id} ${a.titel} ${a.an ?? ''}`.toLowerCase().includes(q);
  const brett = useHole<BrettT>(projekt ? `/api/brett?projekt=${encodeURIComponent(projekt)}` : null, 5000);
  useEffect(() => { document.title = `Auftragsbrett${projekt ? ` ${projekt}` : ''} – Fat Man`; }, [projekt]);

  const kopf = (
    <div className="seite-kopf">
      <div>
        <h1>Auftragsbrett</h1>
        <p className="lead">Jeder Auftrag aus dem <Begriff k="register">Register</Begriff>, auf seinem Weg von offen bis fertig. Schreiben darf nur der Taskmanager, hier liest du mit.</p>
      </div>
      <div className="kopf-werkzeuge">
        {projekt ? <Suche wert={suche} setze={setSuche} label="Aufträge durchsuchen" platzhalter="Auftrag, Titel oder Rolle" /> : null}
        {liste.length > 1 ? <ProjektWahl namen={liste} laufend={laufend} aktiv={projekt} href={(p) => `#brett/${encodeURIComponent(p)}`} /> : null}
      </div>
    </div>
  );

  if (!projekt) {
    return (
      <>{kopf}
        <section className="panel leer">
          <p>Noch gibt es kein Projekt. Sobald du eine Sitzung startest, legt der Taskmanager hier jeden Auftrag als Zettel an.</p>
          <a className="btn btn-primary" href="#neu/1"><Icon n="plus" />Erste Sitzung anlegen</a>
        </section>
      </>
    );
  }

  const b = brett.daten;
  return (
    <>
      {kopf}
      {q && b ? <p className="treffer" role="status">{b.auftraege.filter(passt).length} von {b.auftraege.length} Aufträgen passen zu „{suche.trim()}“.</p> : null}
      {brett.fehler === 'nicht gefunden' ? (
        <section className="panel leer"><p>Das Projekt „{projekt}“ gibt es nicht oder es ist geschützt.</p><a className="btn" href="#brett">Zum ersten Projekt</a></section>
      ) : brett.fehler && !b ? (
        <section className="panel leer"><p>Der Leitstand-Server antwortet gerade nicht. Das Brett lädt von selbst neu.</p><button className="btn" onClick={brett.neu}>Jetzt neu laden</button></section>
      ) : !b ? (
        <div className="brett" aria-busy="true">{SPALTEN.map((s) => <section key={s.id} className="spalte"><div className="spalte-kopf"><h2>{s.name}</h2></div><div className="skelett" /><div className="skelett" /></section>)}</div>
      ) : b.auftraege.length === 0 ? (
        <section className="panel leer">
          <p>Für {projekt} steht noch kein Auftrag im Register. Der Taskmanager trägt jeden Auftrag ein, bevor er ihn vergibt. Dann erscheint er hier in „Offen“.</p>
          <span className="mags"><Magnet rolle="taskmanager" /><Magnet rolle="worker" /><Magnet rolle="pruefer" /></span>
        </section>
      ) : (
        <div className={`brett-flaeche${auswahl ? ' mit-rueck' : ''}`}>
          <div className="brett" aria-label={`Aufträge von ${projekt}`}>
            {SPALTEN.map((s) => {
              const in_ = b.auftraege.filter((a) => a.spalte === s.id && passt(a));
              return (
                <section key={s.id} className="spalte" data-spalte={s.id} aria-labelledby={`sp-${s.id}`}>
                  <div className="spalte-kopf"><h2 id={`sp-${s.id}`}>{s.name}</h2><span className="count" aria-label={`${in_.length} Aufträge`}>{in_.length}</span></div>
                  {in_.length ? <ul>{in_.map((a) => <Zettel key={a.id} a={a} projekt={projekt} aktiv={a.id === auswahl} />)}</ul> : <p className="spalte-leer">{q ? 'Kein Treffer.' : s.leer}</p>}
                </section>
              );
            })}
          </div>
          {auswahl ? <RueckgabePanel projekt={projekt} id={auswahl} /> : null}
        </div>
      )}
      {b ? <p className="fussnote">Register zuletzt geändert {zeitText(b.stand) ? `um ${zeitText(b.stand)} Uhr` : 'unbekannt'}. Das Brett lädt alle 5 Sekunden neu.</p> : null}
    </>
  );
}
