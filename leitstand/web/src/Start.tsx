import { useState } from 'react';
import { ampel, dauerSeit } from '../../shared/logik.ts';
import type { Konto, Lage, Sitzung } from '../../shared/typen.ts';
import { Begriff, Icon, Kontingentring, Magnet } from './bausteine.tsx';
import { anzeigeName, modellName, rollenLabel } from './texte.ts';

type Filter = 'alle' | 'laeuft' | 'wartet' | 'pausiert';
const FILTER: [Filter, string][] = [['alle', 'Alle'], ['laeuft', 'Laufend'], ['wartet', 'Wartet'], ['pausiert', 'Pausiert']];

function Zustand({ s }: { s: Sitzung }) {
  if (s.zustand === 'wartet') return <span className="state wait"><span className="dot wait" />wartet auf dich</span>;
  if (s.zustand === 'pausiert') return <span className="state idle"><span className="dot idle" />pausiert</span>;
  if (s.zustand === 'steht') return <span className="state stop"><span className="dot aus" />steht</span>;
  return <span className="state ok"><span className="dot ok puls" />läuft</span>;
}

function Zeile({ s, konten, offen, umschalten, jetzt }: { s: Sitzung; konten: Konto[]; offen: boolean; umschalten: () => void; jetzt: Date }) {
  const k = (id: string) => konten.find((x) => x.id === id);
  const anteil = s.gesamt ? Math.round((100 * s.fertig) / s.gesamt) : 0;
  return (
    <li className="row" data-open={offen} data-projekt={s.projekt}>
      <button className="row-main" aria-expanded={offen} onClick={umschalten}>
        <span className="proj"><b>{s.projekt}</b><small>{s.team.length} Rollen{s.seit ? ` · ${dauerSeit(s.seit, jetzt)}` : ''}</small></span>
        <span className="tags">{s.team.map((t) => <Magnet key={t.name} rolle={t.rolle} label={anzeigeName(t.name)} sub={k(t.konto)?.kurz || t.konto} zustand={t.zustand} />)}</span>
        <span className="prog">
          <small><span>{s.gesamt ? `${s.fertig} von ${s.gesamt} Aufträgen` : 'noch keine Aufträge'}</span></small>
          <span className="prog-bar"><i style={{ width: `${anteil}%` }} /></span>
          <Zustand s={s} />
        </span>
        <svg className="i chev" aria-hidden="true"><use href="#i-chev" /></svg>
      </button>
      <div className="detail"><div>
        <div className="lage">
          <h3>Was passiert gerade?</h3>
          <ul>{s.team.map((t) => (
            <li key={t.name}>
              <Magnet rolle={t.rolle} label={rollenLabel(t.name, t.rolle)} zustand={t.zustand} />
              <span className="was">{t.was}</span>
              <span className="wer">{k(t.konto)?.name || t.konto} · {modellName(t.modell, k(t.konto)?.modelle)}</span>
            </li>))}
          </ul>
        </div>
        <div className="row-actions">
          <button className="btn" disabled title="Kommt mit Etappe U5 (Steuerung)"><Icon n="pause" />Pause</button>
          <button className="btn" disabled title="Kommt mit Etappe U5 (Steuerung)"><Icon n="stop" />Stopp …</button>
          <span className="pflicht">Pause und Stopp folgen mit Etappe U5. Das Team läuft in <Begriff k="herdr" />, Sitzung „fatman“.</span>
        </div>
      </div></div>
    </li>
  );
}

export function Start({ lage, verbunden, jetzt }: { lage: Lage | null; verbunden: boolean; jetzt: Date }) {
  const [filter, setFilter] = useState<Filter>('alle');
  const [zu, setZu] = useState<Record<string, boolean>>({});
  if (!lage) {
    return (
      <>
        <section className="ampel" aria-busy="true"><div className="ampel-light" aria-hidden="true"><span /><span /><span /></div><div><h1>Lagebild wird geladen …</h1></div></section>
        <div className="grid"><section className="panel"><div className="skelett" /><div className="skelett" /></section><div /></div>
      </>
    );
  }
  const a = ampel(lage);
  const liste = lage.sitzungen.filter((s) => filter === 'alle' || s.zustand === filter);
  const ersteOffen = lage.sitzungen[0]?.projekt;
  const istOffen = (p: string) => zu[p] ?? p === ersteOffen;
  return (
    <>
      {lage.demo ? <p className="demo-note"><Icon n="info" /> Beispieldaten – Vorführmodus ohne echte Teams.</p> : null}
      {!verbunden ? <p className="verbindung" role="status"><Icon n="warn" /> Verbindung zum Leitstand-Server unterbrochen. Er verbindet sich von selbst neu.</p> : null}
      {!lage.herdr && !lage.demo ? <p className="demo-note"><Icon n="info" /> Die herdr-Sitzung „fatman“ läuft gerade nicht. Sie startet mit dem ersten Team.</p> : null}
      <section className="ampel" aria-labelledby="ampel-t" data-farbe={a.farbe}>
        <div className="ampel-light" aria-hidden="true">
          <span className={`r${a.farbe === 'rot' ? ' on' : ''}`} /><span className={`y${a.farbe === 'gelb' ? ' on' : ''}`} /><span className={`g${a.farbe === 'gruen' ? ' on' : ''}`} />
        </div>
        <div><h1 id="ampel-t">{a.titel}</h1><p>{a.text}</p></div>
        {a.farbe === 'gelb' ? <a className="btn btn-big" href="#fragen"><Icon n="ask" /> Frage ansehen</a>
          : a.farbe === 'leer' ? <a className="btn btn-big btn-primary" href="#neu/1"><Icon n="plus" /> Neue Sitzung</a> : <span />}
      </section>

      <div className="grid">
        <section className="panel" aria-labelledby="sitz-t">
          <div className="panel-head">
            <h2 id="sitz-t">Sitzungen</h2><span className="count">{lage.sitzungen.length}</span>
            {lage.sitzungen.length ? (
              <div className="seg" role="group" aria-label="Filter">
                {FILTER.map(([f, t]) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{t}</button>)}
              </div>) : null}
          </div>
          {lage.sitzungen.length === 0 ? (
            <div className="leer">
              <p>Hier erscheint jedes laufende Team als Zeile auf der Tafel: jede Rolle ein farbiges Schild, daneben der Fortschritt.</p>
              <span className="mags"><Magnet rolle="taskmanager" /><Magnet rolle="worker" /><Magnet rolle="pruefer" /></span>
              <a className="btn btn-primary" href="#neu/1"><Icon n="plus" />Erste Sitzung anlegen</a>
            </div>
          ) : liste.length === 0 ? <p className="empty-ok">Keine Sitzung mit diesem Filter.</p> : (
            <ul className="rows">{liste.map((s) => <Zeile key={s.projekt} s={s} konten={lage.konten} jetzt={jetzt} offen={istOffen(s.projekt)} umschalten={() => setZu({ ...zu, [s.projekt]: !istOffen(s.projekt) })} />)}</ul>
          )}
        </section>

        <div className="side">
          <section className="panel" aria-labelledby="warte-t" id="fragen">
            <div className="panel-head"><h2 id="warte-t">Wartet auf dich</h2><span className="count">{lage.fragen.length}</span></div>
            {lage.fragen.length === 0 ? <p className="empty-ok">Nichts offen. Fragt eine Rolle etwas, erscheint es hier.</p> : lage.fragen.map((f) => (
              <div className="ask" key={f.id}>
                <div className="ask-top"><Icon n="ask" /> {f.projekt} · {anzeigeName(f.von)} · <Begriff k="stufe2" /></div>
                <p>{f.text}</p>
              </div>
            ))}
          </section>
          <section className="panel" aria-labelledby="kont-t">
            <div className="panel-head"><h2 id="kont-t"><Begriff k="kontingent">Kontingente</Begriff></h2></div>
            <div className="konten">{lage.konten.map((k) => <Kontingentring key={k.id} k={k} jetzt={jetzt} />)}</div>
            <div className="legend"><span><i style={{ background: 'var(--ink)' }} />außen: <Begriff k="fenster" /></span><span><i style={{ background: 'var(--text-3)' }} />innen: Woche</span></div>
          </section>
        </div>
      </div>
    </>
  );
}
