// Lernen (AP11): Was Fat Man aus jedem Projekt lernt. Auswertung ohne KI, Empfehlungen mit Freigabestufe,
// Teamvorschlag für den nächsten Start, gemessener Verbrauch, Wirkungskontrolle und Muster über Projekte.
import { useEffect, useState } from 'react';
import { KONTO_NAMEN, startwertProStunde } from '../../shared/logik.ts';
import type { Aenderung, Auswertung, Empfehlung, KontoId, Lage, LernenAntwort, RollenArt, Summe } from '../../shared/typen.ts';
import { Begriff, Icon, Magnet, ProjektWahl } from './bausteine.tsx';
import { sende, useHole } from './daten.ts';
import { anzeigeName, rollenLabel, ROLLEN } from './texte.ts';

const prozent = (x: number | null | undefined) => (x == null ? '–' : `${Math.round(x * 100)} %`);
const zahl = (x: number | null | undefined, n = 1) => (x == null ? '–' : x.toLocaleString('de-DE', { maximumFractionDigits: n }));
const STUFE: Record<number, string> = { 0: 'Hinweis', 1: 'Stufe 1 · übernimmt Fat Man', 2: 'Stufe 2 · deine Entscheidung' };
const ANTEILE: [keyof Auswertung['rollen'][string]['anteile'], string][] = [['arbeitet', 'arbeitet'], ['wartet', 'wartet'], ['fragt', 'fragt'], ['unerreichbar', 'nicht erreichbar'], ['kontingent', 'Kontingent'], ['aus', 'läuft nicht']];
const KENNZAHL: Record<string, string> = {
  leerlauf_worker: 'Leerlauf der Worker', nacharbeit_quote: 'Nacharbeit', punkte_je_auftrag: 'Punkte je Lieferung', schlange_median_min: 'Wartezeit in der Schlange (min)',
  zeit_ueber_grenze_min: 'Zeit über der Grenze (min)', r19_gleicher_anbieter: 'Prüfungen beim selben Anbieter', fliessband_naechster_median_min: 'Warten bis zum nächsten Auftrag (min)',
};
const WIRKUNG: Record<Aenderung['status'], [string, string]> = { aktiv: ['wartet auf das nächste Projekt', 'idle'], gewirkt: ['hat gewirkt', 'ok'], ohne_wirkung: ['ohne Wirkung', 'wait'], zurueckgenommen: ['zurückgenommen', 'idle'] };

function wert(kennzahl: string, x: number | null | undefined): string {
  return /quote|leerlauf/.test(kennzahl) ? prozent(x) : zahl(x);
}

function Anteile({ a }: { a: Auswertung['rollen'][string]['anteile'] }) {
  const teile = ANTEILE.filter(([k]) => (a[k] || 0) > 0);
  if (!teile.length) return <span className="leise">keine Zustandsdaten</span>;
  return (
    <span className="anteile" role="img" aria-label={teile.map(([k, n]) => `${n} ${prozent(a[k])}`).join(', ')}>
      {teile.map(([k]) => <i key={k} data-k={k} style={{ flexGrow: a[k] }} title={`${k} ${prozent(a[k])}`} />)}
    </span>
  );
}

function EmpfehlungKarte({ e, entscheidung, entscheiden, laeuft }: { e: Empfehlung; entscheidung?: 'uebernehmen' | 'verwerfen'; entscheiden: (id: string, a: 'uebernehmen' | 'verwerfen') => void; laeuft: boolean }) {
  const waehlbar = e.stufe > 0 && e.sicherheit === 'empfehlung';
  const stand = entscheidung === 'verwerfen' ? 'verworfen' : entscheidung === 'uebernehmen' ? 'übernommen' : e.stufe === 1 && waehlbar ? 'übernommen (automatisch)' : null;
  return (
    <li className="empf" data-id={e.id} data-stufe={e.stufe}>
      <div className="empf-kopf">
        {e.sicherheit === 'beobachtung' ? <span className="stufe beob">Beobachtung, noch zu wenige Daten</span> : <span className={`stufe s${e.stufe}`}>{STUFE[e.stufe]}</span>}
        {e.kandidat ? <span className="stufe beob">Kandidat {e.kandidat}</span> : null}
        {stand ? <span className="empf-stand" data-stand={entscheidung || 'auto'}>{stand}</span> : null}
      </div>
      <b>{e.titel}</b>
      <p>{e.text}</p>
      {e.entwurf ? <details><summary>Entwurf ansehen</summary><pre>{e.entwurf}</pre></details> : null}
      {waehlbar ? (
        <div className="empf-knoepfe">
          {entscheidung !== 'uebernehmen' && (e.stufe === 2 || entscheidung === 'verwerfen') ? <button className="btn btn-primary" disabled={laeuft} onClick={() => entscheiden(e.id, 'uebernehmen')}><Icon n="check" />Übernehmen</button> : null}
          {entscheidung !== 'verwerfen' ? <button className="btn" disabled={laeuft} onClick={() => entscheiden(e.id, 'verwerfen')}><Icon n="x" />{e.stufe === 1 ? 'Nicht übernehmen' : 'Verwerfen'}</button> : null}
        </div>
      ) : null}
    </li>
  );
}

export function Lernen({ lage, teil }: { lage: Lage | null; teil: string[] }) {
  const projekt = teil[1] || '';
  const l = useHole<LernenAntwort>(`/api/lernen${projekt ? `?projekt=${encodeURIComponent(projekt)}` : ''}`, 30000);
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState('');
  useEffect(() => { document.title = 'Lernen – Fat Man'; }, []);
  const laufend = lage?.sitzungen.map((s) => s.projekt) || [];
  const a = l.daten?.auswertung || null;
  const w = l.daten?.wissen;

  async function aktion(pfad: string, daten: unknown, erfolg: string) {
    setLaeuft(true); setMeldung('');
    try {
      const r = await sende<{ ok: boolean; fehler?: string }>(pfad, daten);
      setMeldung(r.ok ? erfolg : r.daten.fehler || 'Das hat nicht geklappt.');
      l.neu();
    } catch { setMeldung('Der Leitstand-Server antwortet gerade nicht.'); }
    setLaeuft(false);
  }
  const entscheiden = (id: string, e: 'uebernehmen' | 'verwerfen') => aktion('/api/lernen/entscheiden', { projekt: a?.projekt, empfehlung: id, entscheidung: e }, e === 'uebernehmen' ? 'Übernommen.' : 'Verworfen.');

  const kopf = (
    <div className="seite-kopf">
      <div>
        <h1>Lernen</h1>
        <p className="lead">Nach jedem Projekt wertet Fat Man aus, was wirklich passiert ist, und verbessert sich: Teambesetzung, Modelle, Verbrauchsschätzung und Regeln. Ohne KI, nur aus den Nachweisen.</p>
      </div>
      {l.daten?.projekte.length ? <ProjektWahl namen={l.daten.projekte} laufend={laufend} aktiv={a?.projekt || ''} href={(p) => `#lernen/${encodeURIComponent(p)}`} /> : null}
    </div>
  );
  if (l.laedt && !l.daten) return <>{kopf}<section className="panel" aria-busy="true"><div className="skelett hoch" /></section></>;
  if (l.fehler === 'nicht gefunden') return <>{kopf}<section className="panel leer"><p>Das Projekt „{projekt}“ gibt es nicht oder es ist geschützt.</p><a className="btn" href="#lernen">Alle Auswertungen</a></section></>;
  if (l.fehler && !l.daten) return <>{kopf}<section className="panel leer"><p>Der Leitstand-Server antwortet gerade nicht.</p><button className="btn" onClick={l.neu}>Jetzt neu laden</button></section></>;

  const s: Partial<Summe> = a?.summe || {};
  const sv = w?.startvorschlag;
  const kalAus = w?.entscheidungen?.kalibrierung_aus === true;
  const ent = l.daten?.entschieden || {};
  const aenderungen = [...(w?.aenderungen || [])].sort((x, y) => Number(x.status === 'zurueckgenommen') - Number(y.status === 'zurueckgenommen'));
  const kal = Object.entries(w?.kalibrierung.werte || {});

  return (
    <>
      {kopf}
      {meldung ? <p className="lern-meldung" role="status">{meldung}</p> : null}
      {!a ? (
        <section className="panel leer">
          <p>Noch keine Auswertung. Sie entsteht von selbst, wenn alle Aufträge im <Begriff k="register">Register</Begriff> fertig sind. Der Taskmanager kann sie auch zu einem Meilenstein anstoßen.</p>
          {laufend.length ? <button className="btn btn-primary" disabled={laeuft} onClick={() => aktion('/api/lernen/auswerten', { projekt: laufend[0] }, `${laufend[0]} ausgewertet.`)}><Icon n="play" />{laufend[0]} jetzt auswerten</button> : null}
        </section>
      ) : (
        <>
          <section className="panel" aria-labelledby="ausw-t">
            <div className="panel-head">
              <h2 id="ausw-t">Auswertung {a.projekt}</h2>
              <span className="leise">{a.anlass === 'projektende' ? 'Projektende' : a.anlass === 'meilenstein' ? 'Meilenstein' : 'auf Abruf'}, {new Date(a.zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
              <button className="btn btn-quiet panel-knopf" disabled={laeuft} onClick={() => aktion('/api/lernen/auswerten', { projekt: a.projekt }, `${a.projekt} neu ausgewertet.`)}>{laeuft ? 'Einen Moment …' : 'Neu auswerten'}</button>
            </div>
            <ul className="kennzahlen">
              <li><span className="wert-name">Aufträge geliefert</span><b>{zahl(s.tasks_geliefert, 0)}{a.summe.register?.gesamt ? ` von ${a.summe.register.gesamt}` : ''}</b></li>
              <li><span className="wert-name">Im ersten Anlauf</span><b>{prozent(s.erstanlauf_quote)}</b></li>
              <li><span className="wert-name">Leerlauf der Worker</span><b>{prozent(s.leerlauf_worker)}</b></li>
              <li><span className="wert-name">Punkte je Lieferung</span><b>{zahl(s.punkte_je_auftrag)}</b></li>
            </ul>
            <div className="tabelle-rahmen">
              <table className="rollen-tabelle">
                <thead><tr><th scope="col">Rolle</th><th scope="col">Konto · Modell</th><th scope="col">Zustellungen</th><th scope="col">mit Nacharbeit</th><th scope="col">Zeit</th><th scope="col">Punkte/h</th></tr></thead>
                <tbody>{Object.values(a.rollen).map((r) => (
                  <tr key={r.name} data-rolle={r.name}>
                    <td><Magnet rolle={r.art as RollenArt} label={rollenLabel(r.name, r.art as RollenArt)} /></td>
                    <td>{KONTO_NAMEN[r.konto as KontoId] || r.konto} · {r.modell}</td>
                    <td>{r.auftraege}</td>
                    <td>{r.art === 'worker' ? `${r.tasks_nacharbeit} von ${r.tasks}` : '–'}</td>
                    <td><Anteile a={r.anteile} /></td>
                    <td>{zahl(r.pro_stunde)}</td>
                  </tr>))}
                </tbody>
              </table>
            </div>
            <div className="legend legend-links">{ANTEILE.map(([k, n]) => <span key={k}><i className="leg-anteil" data-k={k} />{n}</span>)}</div>
          </section>

          <div className="lern-raster">
            <section className="panel" aria-labelledby="empf-t">
              <div className="panel-head"><h2 id="empf-t">Empfehlungen</h2><span className="count">{a.empfehlungen.length}</span></div>
              {a.empfehlungen.length ? <ul className="empf-liste">{a.empfehlungen.map((e) => <EmpfehlungKarte key={e.id} e={e} entscheidung={ent[e.id]} entscheiden={entscheiden} laeuft={laeuft} />)}</ul>
                : <p className="empty-ok">Keine. Das Projekt lief ohne auffällige Muster.</p>}
            </section>
            <section className="panel" aria-labelledby="team-t">
              <div className="panel-head"><h2 id="team-t">Team für das nächste Projekt</h2></div>
              <div className="team-vorschlag">
                <span className="tags">{Object.entries(a.teamvorschlag.zuordnung).map(([k, z]) => {
                  const art = (k.startsWith('worker-') ? 'worker' : k) as RollenArt;
                  return <Magnet key={k} rolle={art} label={art === 'worker' ? k : ROLLEN[art]?.name || k} sub={`${KONTO_NAMEN[z.konto] || z.konto}${z.modell ? `, ${z.modell}` : ''}`} />;
                })}</span>
                <ul className="begruendung">{a.teamvorschlag.begruendung.map((b) => <li key={b}>{b}</li>)}</ul>
                {sv && sv.id === a.id ? (
                  <p className="sv-stand" data-status={sv.status}>
                    {sv.status === 'aktiv' ? <>Der Assistent bietet diesen Vorschlag beim nächsten Start an, du bestätigst ihn dort. <Begriff k="stufe1">Was heißt Stufe 1?</Begriff></>
                      : sv.status === 'verworfen' ? 'Verworfen: Der Assistent bietet ihn nicht an.' : sv.status === 'unveraendert' ? 'Ohne Änderung gegenüber dem bisherigen Team.' : 'Zurückgenommen.'}
                  </p>) : null}
                {a.teamvorschlag.veraendert ? (
                  <div className="empf-knoepfe">
                    {sv?.id === a.id && sv.status === 'aktiv'
                      ? <button className="btn" disabled={laeuft} onClick={() => entscheiden('teamvorschlag', 'verwerfen')}><Icon n="x" />Vorschlag verwerfen</button>
                      : <button className="btn btn-primary" disabled={laeuft} onClick={() => entscheiden('teamvorschlag', 'uebernehmen')}><Icon n="check" />Vorschlag übernehmen</button>}
                  </div>) : null}
              </div>
            </section>
          </div>
        </>
      )}

      {w ? (
        <section className="panel" aria-labelledby="wissen-t">
          <div className="panel-head"><h2 id="wissen-t">Was Fat Man schon gelernt hat</h2><span className="leise">aus {w.projekte.length} Projekt{w.projekte.length === 1 ? '' : 'en'}</span></div>
          <div className="wissen">
            <div>
              <h3>Verbrauch je Rolle und Arbeitsstunde</h3>
              {kal.length ? (
                <table className="kal-tabelle">
                  <thead><tr><th scope="col">Anbieter · Modell</th><th scope="col">gemessen</th><th scope="col">Startwert</th><th scope="col">Grundlage</th></tr></thead>
                  <tbody>{kal.map(([k, v]) => {
                    const [anbieter, modell] = k.split('|');
                    const konto = (anbieter === 'claude' ? 'konto2' : anbieter === 'codex' ? 'codex' : 'agy') as KontoId;
                    return (
                      <tr key={k} data-schluessel={k}>
                        <td>{anbieter} · {modell}</td><td><b>{zahl(v.pro_stunde)} %</b></td><td>{zahl(startwertProStunde(konto, modell))} %</td>
                        <td>{v.arbeit_h < 0.5 ? 'zu wenig Arbeitszeit' : `${v.projekte} Projekt${v.projekte === 1 ? '' : 'e'}, ${zahl(v.arbeit_h)} Arbeitsstunden`}</td>
                      </tr>);
                  })}</tbody>
                </table>) : <p className="empty-ok">Noch keine Messwerte.</p>}
              <div className="opt">
                <div><b>Gemessene Werte im Assistenten nutzen</b><small>Sonst rechnet der Assistent mit den groben Startwerten.</small></div>
                <button className="switch" role="switch" aria-checked={!kalAus} aria-label="Gemessene Werte im Assistenten nutzen" disabled={laeuft}
                  onClick={() => aktion('/api/lernen/kalibrierung', { an: kalAus }, kalAus ? 'Gemessene Werte sind wieder an.' : 'Der Assistent rechnet jetzt mit den Startwerten.')} />
              </div>
            </div>
            <div>
              <h3>Wirkung übernommener Änderungen</h3>
              {aenderungen.length ? (
                <ul className="wirkung-liste">{aenderungen.map((c) => {
                  const letzte = c.messungen[c.messungen.length - 1];
                  const [text, klasse] = WIRKUNG[c.status];
                  return (
                    <li key={c.id} data-id={c.id} data-status={c.status}>
                      <div><b>{c.titel}</b><small>{c.projekt} · {c.quelle === 'auto' ? 'von Fat Man' : 'von dir'} übernommen{c.ziel ? ` · ${KENNZAHL[c.ziel.kennzahl] || c.ziel.kennzahl}: ${wert(c.ziel.kennzahl, c.ziel.ausgangswert)}${letzte ? ` → ${wert(c.ziel.kennzahl, letzte.wert)} (${letzte.projekt})` : ''}` : ''}</small></div>
                      <span className={`state ${klasse}`}>{text}</span>
                      {c.status === 'aktiv' || c.status === 'ohne_wirkung' ? <button className="btn btn-quiet" disabled={laeuft} onClick={() => aktion('/api/lernen/zuruecknehmen', { aenderung: c.id }, 'Zurückgenommen.')}>Zurücknehmen</button> : <span />}
                    </li>);
                })}</ul>) : <p className="empty-ok">Noch keine Änderung übernommen.</p>}
              <h3>Muster über Projekte</h3>
              {w.muster.length ? <ul className="muster-liste">{w.muster.map((m) => <li key={m.schluessel}><b>{m.titel}</b><small>in {m.anzahl} Projekten ({m.projekte.map(anzeigeName).join(', ')}){m.kandidat ? ` · Kandidat ${m.kandidat}` : ' · neuer Kandidat-Entwurf'}</small></li>)}</ul>
                : <p className="empty-ok">Noch kein Problem, das sich in mehreren Projekten wiederholt.</p>}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
