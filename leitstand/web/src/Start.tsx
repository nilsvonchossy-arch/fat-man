import { useState } from 'react';
import { ampel, dauerSeit, GRENZE_STANDARD, grenzeFuerKonto, grenzeSatz5 } from '../../shared/logik.ts';
import type { Konto, Lage, Sitzung } from '../../shared/typen.ts';
import { Begriff, Icon, Kontingentring, Magnet } from './bausteine.tsx';
import { sende } from './daten.ts';
import { anzeigeName, modellName, rollenLabel } from './texte.ts';

type Filter = 'alle' | 'laeuft' | 'wartet' | 'pausiert';
const FILTER: [Filter, string][] = [['alle', 'Alle'], ['laeuft', 'Laufend'], ['wartet', 'Wartet'], ['pausiert', 'Pausiert']];

/** Zustand als Wort mit Symbol aus demselben Satz wie überall (keine Deko-Punkte, hallmark 63). */
function Zustand({ s }: { s: Sitzung }) {
  if (s.zustand === 'wartet') return <span className="state wait"><Icon n="ask" />wartet auf dich</span>;
  if (s.zustand === 'pausiert') return <span className="state idle"><Icon n="pause" />pausiert</span>;
  if (s.zustand === 'steht') return <span className="state stop"><Icon n="stop" />steht</span>;
  return <span className="state ok"><Icon n="play" />läuft</span>;
}

/** Uhrzeit für „pausiert seit“: heute nur die Uhrzeit, sonst mit Wochentag. */
function uhrzeit(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (d.toDateString() === new Date().toDateString()) return `${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
  return d.toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Stillstand trotz offener Aufträge (Weckruf der Brücke): kurz in der Zeile, ausführlich im aufgeklappten Teil. */
function StillKurz({ s }: { s: Sitzung }) {
  const w = s.stillstand;
  if (!w) return null;
  return <small className="still-kurz">steht seit {uhrzeit(w.seit)}{w.erinnert ? ', du wurdest erinnert' : w.naechster ? `, nächster Weckruf ${uhrzeit(w.naechster)}` : ''}</small>;
}

function StillLang({ s, jetzt }: { s: Sitzung; jetzt: Date }) {
  const w = s.stillstand;
  if (!w) return null;
  return (
    <p className="stillstand" data-erinnert={w.erinnert ? 'ja' : 'nein'}>
      <Icon n="warn" />
      <span>
        Team steht seit {uhrzeit(w.seit)} still ({dauerSeit(w.seit, jetzt).replace(/^seit /, '')}), {w.offen} {w.offen === 1 ? 'Auftrag' : 'Aufträge'} offen. Grund: {w.grund}.{' '}
        {w.naechster ? `Nächster Weckruf um ${uhrzeit(w.naechster)}.` : 'Kein Weckruf geplant.'}
        {w.weckrufe ? ` Bisher ${w.weckrufe} ${w.weckrufe === 1 ? 'Weckruf' : 'Weckrufe'} an den Taskmanager.` : ''}
        {w.erinnert ? ` Fat Man hat dich um ${uhrzeit(w.erinnert)} erinnert.` : ''}
      </span>
    </p>
  );
}

function PauseKnopf({ s }: { s: Sitzung }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState('');
  const pausiert = !!s.pausiert;
  const seit = s.pauseSeit ? uhrzeit(s.pauseSeit) : '';
  const umschalten = async () => {
    setLaeuft(true); setFehler('');
    try {
      const r = await sende<{ ok: boolean; fehler?: string }>('/api/pause', { projekt: s.projekt, pausiert: !pausiert });
      if (!r.ok) setFehler(r.daten.fehler || 'Das hat nicht geklappt.');
    } catch { setFehler('Der Leitstand-Server antwortet gerade nicht.'); }
    setLaeuft(false);
  };
  return (
    <>
      <button className="btn" onClick={umschalten} disabled={laeuft} aria-describedby={`pause-erkl-${s.projekt}`}>
        <Icon n={pausiert ? 'play' : 'pause'} />{laeuft ? 'Einen Moment …' : pausiert ? 'Fortsetzen' : 'Pause'}
      </button>
      <span className="pflicht" id={`pause-erkl-${s.projekt}`}>
        {pausiert ? `Pausiert${seit ? ` seit ${seit}` : ''}: neue Aufträge warten, bis du fortsetzt.` : <>Laufendes wird fertig, Neues wartet. <Begriff k="pause">Was passiert dabei?</Begriff></>}
      </span>
      {fehler ? <span className="fehler-inline" role="alert">{fehler}</span> : null}
    </>
  );
}

function Zeile({ s, konten, offen, umschalten, jetzt }: { s: Sitzung; konten: Konto[]; offen: boolean; umschalten: () => void; jetzt: Date }) {
  const k = (id: string) => konten.find((x) => x.id === id);
  const anteil = s.gesamt ? Math.round((100 * s.fertig) / s.gesamt) : 0;
  const p = encodeURIComponent(s.projekt);
  return (
    <li className="row" data-open={offen} data-projekt={s.projekt}>
      <button className="row-main" aria-expanded={offen} onClick={umschalten}>
        <span className="proj"><b>{s.projekt}</b><small>{s.team.length} Rollen{s.seit ? `, ${dauerSeit(s.seit, jetzt)}` : ''}</small></span>
        <span className="tags">{s.team.map((t) => <Magnet key={t.name} rolle={t.rolle} label={anzeigeName(t.name)} sub={k(t.konto)?.kurz || t.konto} zustand={t.zustand} />)}</span>
        <span className="prog">
          <small><span>{s.gesamt ? `${s.fertig} von ${s.gesamt} Aufträgen` : 'noch keine Aufträge'}</span></small>
          <span className="prog-bar" role="progressbar" aria-valuenow={anteil} aria-valuemin={0} aria-valuemax={100} aria-label={`Fortschritt ${s.projekt}`}><i style={{ transform: `scaleX(${anteil / 100})` }} /></span>
          <Zustand s={s} />
          <StillKurz s={s} />
        </span>
        <svg className="i chev" aria-hidden="true"><use href="#i-chev" /></svg>
      </button>
      <div className="detail"><div>
        <div className="lage">
          <h3>Was passiert gerade?</h3>
          <ul>{s.team.map((t) => (
            <li key={t.name} data-rolle={t.name} data-s={t.zustand}>
              <Magnet rolle={t.rolle} label={rollenLabel(t.name, t.rolle)} zustand={t.zustand} />
              <span className="was">{t.was}{t.hinweis ? <span className="was-hinweis"><Icon n="warn" /><span>{t.hinweis}</span></span> : null}</span>
              <span className="wer">{k(t.konto)?.name || t.konto}, {modellName(t.modell, k(t.konto)?.modelle)}</span>
            </li>))}
          </ul>
          <StillLang s={s} jetzt={jetzt} />
          <p className="grenze-projekt" data-quelle={(s.grenze ?? GRENZE_STANDARD).quelle}><Begriff k="grenze">Kontingentgrenze</Begriff>: {grenzeSatz5(s.grenze ?? GRENZE_STANDARD)}</p>
        </div>
        <div className="row-actions">
          <PauseKnopf s={s} />
          <span className="row-links">
            <a className="btn btn-quiet" href={`#brett/${p}`}>Auftragsbrett</a>
            <a className="btn btn-quiet" href={`#protokolle/${p}/alle`}>Protokoll</a>
          </span>
        </div>
      </div></div>
    </li>
  );
}

function ErsteSchritte() {
  const [weg, setWeg] = useState(() => { try { return localStorage.getItem('fm-hilfe-gesehen') === '1'; } catch { return true; } });
  if (weg) return null;
  const zu = () => { try { localStorage.setItem('fm-hilfe-gesehen', '1'); } catch { /* privat */ } setWeg(true); };
  return (
    <aside className="erste" aria-label="Erste Schritte">
      <Icon n="bulb" />
      <p>Neu im Leitstand? Die Hilfe zeigt in zwei Minuten, wie dein Team arbeitet und was jeder Begriff bedeutet.</p>
      <a className="btn" href="#hilfe" onClick={zu}>Hilfe öffnen</a>
      <button className="btn btn-quiet btn-icon" onClick={zu} aria-label="Hinweis ausblenden"><Icon n="x" /></button>
    </aside>
  );
}

export function Start({ lage, verbunden, jetzt, teil }: { lage: Lage | null; verbunden: boolean; jetzt: Date; teil: string[] }) {
  const filter = (FILTER.find(([f]) => f === teil[1])?.[0] || 'alle') as Filter;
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
      {lage.demo ? <p className="demo-note"><Icon n="info" /> Beispieldaten im Vorführmodus, ohne echte Teams.</p> : null}
      {!verbunden ? <p className="verbindung" role="status"><Icon n="warn" /> Verbindung zum Leitstand-Server unterbrochen. Er verbindet sich von selbst neu.</p> : null}
      {!lage.herdr && !lage.demo ? <p className="demo-note"><Icon n="info" /> Die herdr-Sitzung „fatman“ läuft gerade nicht. Sie startet mit dem ersten Team.</p> : null}
      <ErsteSchritte />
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
                {FILTER.map(([f, t]) => <a key={f} href={f === 'alle' ? '#start' : `#start/${f}`} aria-current={filter === f ? 'page' : undefined}>{t}</a>)}
              </div>) : null}
          </div>
          {lage.sitzungen.length === 0 ? (
            <div className="leer">
              <p>Hier erscheint jedes laufende Team als Zeile auf der Tafel: jede Rolle ein farbiges Schild, daneben der Fortschritt.</p>
              <span className="mags"><Magnet rolle="taskmanager" /><Magnet rolle="worker" /><Magnet rolle="pruefer" /></span>
              <a className="btn btn-primary" href="#neu/1"><Icon n="plus" />Erste Sitzung anlegen</a>
            </div>
          ) : liste.length === 0 ? <p className="empty-ok">Keine Sitzung mit diesem Filter. <a href="#start">Alle zeigen</a></p> : (
            <ul className="rows">{liste.map((s) => <Zeile key={s.projekt} s={s} konten={lage.konten} jetzt={jetzt} offen={istOffen(s.projekt)} umschalten={() => setZu({ ...zu, [s.projekt]: !istOffen(s.projekt) })} />)}</ul>
          )}
        </section>

        <div className="side">
          <section className="panel" aria-labelledby="warte-t" id="fragen">
            <div className="panel-head"><h2 id="warte-t">Wartet auf dich</h2><span className="count">{lage.fragen.length}</span></div>
            {lage.fragen.length === 0 ? <p className="empty-ok">Nichts offen. Fragt eine Rolle etwas, erscheint es hier.</p> : lage.fragen.map((f) => (
              <div className="ask" key={f.id}>
                <div className="ask-top"><Icon n={f.art ? 'warn' : 'ask'} /><span><b>{f.projekt}</b>, {f.entscheidungen ? 'offene Entscheidung' : f.art === 'unerreichbar' ? `${anzeigeName(f.von)} ist nicht erreichbar` : f.art === 'stillstand' ? 'Team steht still' : `${anzeigeName(f.von)} fragt`}</span>{f.art ? null : <Begriff k="stufe2" />}</div>
                <p>{f.text}</p>
                {f.entscheidungen ? <div className="entscheidung">{f.entscheidungen}</div> : null}
              </div>
            ))}
            {lage.fragen.length ? <p className="hinweis-fragen">So antwortest du: im Fenster der Rolle in herdr. Antworten direkt hier im Leitstand kommen später mit einem sicheren Freigabe-Weg.</p> : null}
          </section>
          <section className="panel" aria-labelledby="kont-t">
            <div className="panel-head"><h2 id="kont-t"><Begriff k="kontingent">Kontingente</Begriff></h2><a className="panel-link" href="#kontingente">Verlauf</a></div>
            <div className="konten">{lage.konten.map((k) => <Kontingentring key={k.id} k={k} jetzt={jetzt} grenze={grenzeFuerKonto(k.id, lage.sitzungen).wert} />)}</div>
            <div className="legend"><span><i className="leg-fuenf" />außen: <Begriff k="fenster" /></span><span><i className="leg-woche" />innen: Woche</span></div>
          </section>
        </div>
      </div>
    </>
  );
}
