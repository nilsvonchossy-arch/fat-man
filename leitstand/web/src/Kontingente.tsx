// Kontingente (Etappe U2): Stand und Verlauf je Konto aus den echten Messwerten (verbrauch/<konto>/log.jsonl).
import { useEffect, useRef, useState } from 'react';
import { GRENZE_STANDARD, grenzeFuerKonto, grenzeSatz, regelName, resetText, tempo } from '../../shared/logik.ts';
import type { KontoGrenze } from '../../shared/logik.ts';
import type { Konto, KontoVerlauf, Lage, Sitzung, VerlaufPunkt } from '../../shared/typen.ts';
import { Begriff, Icon, Kontingentring } from './bausteine.tsx';
import { useHole } from './daten.ts';

const B = 960, H = 240, L = 54, R = 12, O = 16, U = 30; // Zeichenfläche und Ränder (Maßstab nahe 1, damit die Schrift nicht wächst)

/** Linie aus Punkten; Lücken über 2 Stunden werden nicht verbunden (keine erfundenen Werte). */
function linie(ps: VerlaufPunkt[], wert: (p: VerlaufPunkt) => number | null, x: (t: number) => number, y: (v: number) => number): string {
  let d = '', vorT = 0, offen = false;
  for (const p of ps) {
    const v = wert(p);
    if (v == null) { offen = false; continue; }
    const neu = !offen || p.t - vorT > 7200;
    d += `${neu ? 'M' : 'L'}${x(p.t).toFixed(1)},${y(v).toFixed(1)}`;
    vorT = p.t; offen = true;
  }
  return d;
}

function Kurve({ v, tage, jetzt, grenze }: { v: KontoVerlauf; tage: number; jetzt: number; grenze: number }) {
  // Die Zeichenfläche folgt der echten Breite (Maßstab 1): auf dem Telefon bleibt die Schrift lesbar, statt mitzuschrumpfen.
  const rahmen = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(B);
  useEffect(() => {
    const el = rahmen.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width > 0) setBreite(Math.round(e.contentRect.width)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const b = Math.min(B, Math.max(300, breite));
  const schmal = b < 600;
  const h = schmal ? 200 : H;
  const von = jetzt - tage * 86400;
  const x = (t: number) => L + ((t - von) / (jetzt - von)) * (b - L - R);
  const y = (p: number) => O + (1 - p / 100) * (h - O - U);
  const ticks = tage === 1 ? (schmal ? [24, 12, 0] : [24, 18, 12, 6, 0]).map((s) => ({ t: jetzt - s * 3600, l: s === 0 ? 'jetzt' : `vor ${s} h` }))
    : (schmal ? [7, 3, 0] : [7, 5, 3, 1, 0]).map((d) => ({ t: jetzt - d * 86400, l: d === 0 ? 'heute' : `vor ${d} T.` }));
  const letzter = [...v.punkte].reverse().find((p) => p.fuenf != null || p.woche != null);
  const beschreibung = `${v.name}: ${letzter ? `5-Stunden-Fenster ${letzter.fuenf ?? 'unbekannt'} Prozent, Woche ${letzter.woche ?? 'unbekannt'} Prozent` : 'keine Messwerte'} im gewählten Zeitraum`;
  return (
    <div ref={rahmen} className="kurve-rahmen">
      <svg className="kurve" viewBox={`0 0 ${b} ${h}`} role="img" aria-label={beschreibung}>
        {[0, 50, 100].map((p) => <g key={p}><line className="raster" x1={L} x2={b - R} y1={y(p)} y2={y(p)} /><text className="achse" x={L - 8} y={y(p) + 4} textAnchor="end">{p} %</text></g>)}
        <line className="grenze" x1={L} x2={b - R} y1={y(grenze)} y2={y(grenze)} />
        <text className="grenze-text" x={b - R} y={y(grenze) - 5} textAnchor="end">Grenze {grenze} %</text>
        {ticks.map((k) => <text key={k.t} className="achse" x={x(k.t)} y={h - 8} textAnchor={k.t === jetzt ? 'end' : 'middle'}>{k.l}</text>)}
        <path className="serie woche" d={linie(v.punkte, (p) => p.woche, x, y)} />
        <path className="serie fuenf" d={linie(v.punkte, (p) => p.fuenf, x, y)} />
        {letzter?.fuenf != null ? <circle className="ende" cx={x(letzter.t)} cy={y(letzter.fuenf)} r="4" /> : null}
      </svg>
    </div>
  );
}

function KontoKarte({ v, k, tage, jetzt, g }: { v: KontoVerlauf; k: Konto | undefined; tage: number; jetzt: Date; g: KontoGrenze }) {
  const sek = Math.round(jetzt.getTime() / 1000);
  const tp = tempo(v.punkte, sek, g.wert);
  const letzte = v.punkte.slice(-8).reverse();
  return (
    <section className="panel konto-karte" aria-labelledby={`k-${v.konto}`} data-konto={v.konto}>
      <div className="konto-karte-links">
        {k ? <Kontingentring k={k} jetzt={jetzt} grenze={g.wert} /> : null}
      </div>
      <div className="konto-karte-rechts">
        <h2 id={`k-${v.konto}`}>{v.name}</h2>
        <ul className="werte">
          <li><span className="wert-name">Tempo</span>
            <span>{tp ? (tp.proStunde > 0 ? `${tp.proStunde.toLocaleString('de-DE')} % pro Stunde` : 'steigt gerade nicht') : 'zu wenig Messwerte in der letzten Stunde'}</span></li>
          <li><span className="wert-name">Bis zur Grenze</span>
            <span>{grenzeSatz(tp, v.fuenfReset, sek)}</span></li>
          <li><span className="wert-name">5-h-Fenster</span><span>{v.fuenfReset ? resetText(v.fuenfReset, jetzt) : 'Neustart unbekannt'}</span></li>
        </ul>
        {v.punkte.length ? <Kurve v={v} tage={tage} jetzt={sek} grenze={g.wert} /> : <p className="zustand-leer">Für diesen Zeitraum gibt es noch keine Messwerte.</p>}
        <div className="legend legend-links"><span><i className="leg-fuenf" />5-h-Fenster</span><span><i className="leg-woche" />Woche</span><span className="leg-grenze-text"><i className="leg-grenze" />keine neuen Aufträge ab {g.wert} % ({g.quelle})</span></div>
        {letzte.length ? (
          <details className="messwerte"><summary>Letzte Messwerte als Tabelle</summary>
            <table><thead><tr><th scope="col">Zeit</th><th scope="col">5-h-Fenster</th><th scope="col">Woche</th></tr></thead>
              <tbody>{letzte.map((p) => <tr key={p.t}><td>{new Date(p.t * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>{p.fuenf == null ? 'keine Angabe' : `${p.fuenf} %`}</td><td>{p.woche == null ? 'keine Angabe' : `${p.woche} %`}</td></tr>)}</tbody>
            </table>
          </details>
        ) : null}
      </div>
    </section>
  );
}

export function Kontingente({ lage, teil, jetzt }: { lage: Lage | null; teil: string[]; jetzt: Date }) {
  const tage = teil[1] === '7' ? 7 : 1;
  const verl = useHole<KontoVerlauf[]>(`/api/verlauf?tage=${tage}`, 60000);
  useEffect(() => { document.title = 'Kontingente – Fat Man'; }, []);
  const konten = lage?.konten || [];
  const sitzungen: Sitzung[] = lage?.sitzungen || [];
  const ohne = konten.filter((k) => !verl.daten?.some((v) => v.konto === k.id));
  return (
    <>
      <div className="seite-kopf">
        <div>
          <h1>Kontingente</h1>
          <p className="lead">Wie viel jedes Konto verbraucht hat und wie schnell es gerade voll wird. Die Kurven zeigen nur echte Messwerte aus der Statuszeile der Rollen.</p>
        </div>
        <div className="seg" role="group" aria-label="Zeitraum">
          <a href="#kontingente" aria-current={tage === 1 ? 'page' : undefined}>24 Stunden</a>
          <a href="#kontingente/7" aria-current={tage === 7 ? 'page' : undefined}>7 Tage</a>
        </div>
      </div>
      {verl.laedt && !verl.daten ? <div className="konto-liste" aria-busy="true"><section className="panel"><div className="skelett hoch" /></section><section className="panel"><div className="skelett hoch" /></section></div>
        : verl.fehler && !verl.daten ? <section className="panel leer"><p>Der Leitstand-Server antwortet gerade nicht.</p><button className="btn" onClick={verl.neu}>Jetzt neu laden</button></section>
        : !verl.daten?.length ? (
          <section className="panel leer">
            <p>Noch keine Messwerte. Sie entstehen, sobald eine Rolle arbeitet: Ihre Statuszeile meldet den Stand des <Begriff k="kontingent">Kontingents</Begriff> alle paar Sekunden.</p>
            <a className="btn btn-primary" href="#neu/1"><Icon n="plus" />Sitzung starten</a>
          </section>
        ) : (
          <div className="konto-liste">{verl.daten.map((v) => <KontoKarte key={v.konto} v={v} k={konten.find((k) => k.id === v.konto)} tage={tage} jetzt={jetzt} g={grenzeFuerKonto(v.konto, sitzungen)} />)}</div>
        )}
      {ohne.length ? (
        <section className="panel ohne-messung" aria-labelledby="ohne-t">
          <div className="panel-head"><h2 id="ohne-t">Ohne Messwerte</h2></div>
          <div className="konten konten-breit">{ohne.map((k) => <Kontingentring key={k.id} k={k} jetzt={jetzt} grenze={grenzeFuerKonto(k.id, sitzungen).wert} />)}</div>
        </section>
      ) : null}
      <p className="fussnote grenzen-fussnote">
        Es gilt je Projekt die eigene Projektregel in dessen CLAUDE.md, sonst Grundregel 16: keine neuen Aufträge ab {GRENZE_STANDARD.fuenf} % im 5-h-Fenster, Stufe 2 ab {GRENZE_STANDARD.stufe2Fuenf} % im 5-h-Fenster oder {GRENZE_STANDARD.stufe2Woche} % der Woche.
        {sitzungen.length ? <> Laufend: {sitzungen.map((s) => `${s.projekt} ${(s.grenze ?? GRENZE_STANDARD).fuenf} % (${regelName(s.grenze ?? GRENZE_STANDARD)})`).join(', ')}.</> : null}
        {' '}<Begriff k="tempo">Wie das Tempo entsteht</Begriff>.
      </p>
    </>
  );
}
