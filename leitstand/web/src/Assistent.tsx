import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { instanzen, MAX_WORKER, planAusStartvorschlag, pruefHinweis, pruefePlan, schaetzung, schaetzungGemessen, verbrauchUnbekannt, VORLAGEN, vorlagenMitWissen, vorschlagZuordnung } from '../../shared/logik.ts';
import type { Konto, KontoId, LernenAntwort, Plan, Projekt, RollenArt, StartErgebnis, Vorlage, Wissen } from '../../shared/typen.ts';
import { Begriff, Icon, Magnet } from './bausteine.tsx';
import { hole, sende } from './daten.ts';
import { modellName, ROLLEN, SCHRITTE } from './texte.ts';

const ARTEN: [Plan['art'], string][] = [['node', 'Node'], ['python', 'Python'], ['web', 'Web'], ['allgemein', 'Allgemein']];
const NAME_OK = /^[a-z0-9][a-z0-9-]{1,40}$/;

function startPlan(): Plan {
  const v = VORLAGEN[1];
  // Voreinstellung nach Nils (30.11./01.12.2026): 5-h-Fenster bis 100 % ausreizen, Woche bis 97 %
  return { projekt: '', neu: false, art: 'node', vorlage: v.id, rollen: { ...v.rollen }, zuordnung: {}, grenze5: 100, grenzeWoche: 97, telegram: true };
}

export function Assistent({ schritt, konten }: { schritt: number; konten: Konto[] }) {
  const [plan, setPlan] = useState<Plan>(startPlan);
  const [projekte, setProjekte] = useState<Projekt[] | null>(null);
  const [eigene, setEigene] = useState<Vorlage[]>([]);
  const [hinweisWeg, setHinweisWeg] = useState(false);
  const [ergebnis, setErgebnis] = useState<StartErgebnis | null>(null);
  const [startet, setStartet] = useState(false);
  const [wissen, setWissen] = useState<Wissen | null>(null);
  const gesehen = useRef(new Set<string>());

  useEffect(() => {
    hole<Projekt[]>('/api/projekte').then((p) => { setProjekte(p); setPlan((x) => (x.projekt || !p.length ? x : { ...x, projekt: p[0].name })); }).catch(() => setProjekte([]));
    hole<Vorlage[]>('/api/vorlagen').then(setEigene).catch(() => setEigene([]));
    // AP11: gemessener Verbrauch, Startvorschlag und übernommene Vorlagen aus dem Lernen
    hole<LernenAntwort>('/api/lernen').then((l) => {
      setWissen(l.wissen);
      const gelernt = l.wissen.vorlagen?.[startPlan().vorlage];
      if (gelernt) setPlan((x) => (x.vorlage === startPlan().vorlage && JSON.stringify(x.rollen) === JSON.stringify(startPlan().rollen) ? { ...x, rollen: { ...gelernt }, zuordnung: {} } : x));
    }).catch(() => setWissen(null));
  }, []);

  // Vorschlag für neue Rolleninstanzen ergänzen, vorhandene Wahl bleibt
  useEffect(() => {
    if (!konten.length) return;
    const v = vorschlagZuordnung(plan.rollen, konten);
    const fehlt = instanzen(plan.rollen).filter((i) => !plan.zuordnung[i.key] && v[i.key]);
    if (fehlt.length) setPlan((x) => ({ ...x, zuordnung: { ...Object.fromEntries(fehlt.map((i) => [i.key, v[i.key]])), ...x.zuordnung } }));
  }, [plan.rollen, plan.zuordnung, konten]);

  useEffect(() => { document.title = `Neue Sitzung, ${SCHRITTE[schritt - 1]} – Fat Man`; }, [schritt]);

  const setze = (teil: Partial<Plan>) => setPlan((x) => ({ ...x, ...teil }));
  const inst = instanzen(plan.rollen);
  const konto = (id: KontoId) => konten.find((k) => k.id === id);
  const vorlagen = vorlagenMitWissen(wissen?.vorlagen);
  const alleVorlagen = [...vorlagen, ...eigene];
  const kal = wissen && wissen.entscheidungen?.kalibrierung_aus !== true ? wissen.kalibrierung : null;
  const sv = wissen?.startvorschlag?.status === 'aktiv' ? wissen.startvorschlag : null;
  const fehler = useMemo(() => pruefePlan(plan, konten), [plan, konten]);
  const projektFehler = !plan.projekt ? 'Bitte ein Projekt wählen oder einen Namen eingeben.'
    : !NAME_OK.test(plan.projekt) ? 'Name: nur Kleinbuchstaben, Ziffern und Bindestrich, 2 bis 41 Zeichen.'
    : plan.neu && projekte?.some((p) => p.name === plan.projekt) ? 'Dieses Projekt gibt es schon. Wähle es oben aus der Liste.' : '';
  const weiterGesperrt = (schritt === 1 && !!projektFehler) || (schritt === 4 && inst.some((i) => !plan.zuordnung[i.key]));

  function waehleVorlage(v: Vorlage) {
    setPlan((x) => ({ ...x, vorlage: v.id, rollen: { ...v.rollen }, zuordnung: {}, startvorschlag: undefined }));
  }
  function nimmVorschlag() {
    if (!sv) return;
    const p = planAusStartvorschlag(sv, konten);
    setPlan((x) => ({ ...x, vorlage: 'gelernt', rollen: p.rollen, zuordnung: p.zuordnung, startvorschlag: sv.id }));
  }
  function aendereRolle(r: RollenArt, n: number) {
    setPlan((x) => {
      const rollen = { ...x.rollen, [r]: n };
      const behalten = new Set(instanzen(rollen).map((i) => i.key));
      return { ...x, rollen, zuordnung: Object.fromEntries(Object.entries(x.zuordnung).filter(([k]) => behalten.has(k))) };
    });
  }

  async function starten() {
    setStartet(true);
    try {
      const r = await sende<StartErgebnis>('/api/sitzungen', plan);
      setErgebnis(r.daten);
    } catch (e) {
      setErgebnis({ ok: false, trocken: false, schritte: [], ausgabe: '', fehler: `Server nicht erreichbar: ${(e as Error).message}` });
    } finally { setStartet(false); }
  }

  const je = schaetzung(plan, kal);
  const gemessen = (id: KontoId) => schaetzungGemessen(plan, id, kal);
  const tafel = (
    <aside className="panel tafel" aria-label="Team-Tafel">
      <h3>Deine Team-Tafel</h3>
      <div className="tafel-board"><div className="stack">
        {inst.map((i) => {
          const z = plan.zuordnung[i.key];
          const k = z && konto(z.konto);
          const neu = !gesehen.current.has(i.key);
          gesehen.current.add(i.key);
          return <Magnet key={i.key} rolle={i.rolle} label={i.rolle === 'worker' ? i.key : ROLLEN[i.rolle].name} sub={k ? `${k.kurz}, ${modellName(z.modell, k.modelle)}` : 'noch offen'} neu={neu} />;
        })}
      </div></div>
      <h3>Verbrauch vor dem Start</h3>
      <div className="est">
        {Object.entries(je).map(([id, v]) => {
          const k = konto(id as KontoId);
          if (!k) return null;
          const jetzt = k.fuenfStunden ?? 0;
          const nach = Math.min(100, jetzt + (v || 0));
          const knapp = nach >= plan.grenze5;
          return (
            <div className="est-row" key={id} data-konto={id}>
              <div className="lbl"><b>{k.name}</b><span>{verbrauchUnbekannt(k.id) ? 'noch nicht messbar, vorsichtig ' : gemessen(k.id) ? 'gemessen, ' : ''}ca. {Math.round(v || 0)} % / Stunde</span></div>
              <div className="est-bar" title={`jetzt ${Math.round(jetzt)} %, nach einer Stunde ca. ${Math.round(nach)} %`}>
                <i style={{ transform: `scaleX(${nach / 100})`, background: `linear-gradient(to right, var(--text-3) 0 ${nach ? (jetzt / nach) * 100 : 0}%, ${knapp ? 'var(--wait)' : 'var(--ink)'} ${nach ? (jetzt / nach) * 100 : 0}% 100%)` }} />
              </div>
            </div>
          );
        })}
        <small>Grau: schon verbraucht. Dunkel: nach einer Stunde mit diesem Team, {Object.keys(je).some((id) => gemessen(id as KontoId)) ? 'aus Messwerten deiner früheren Projekte, wo es sie gibt, sonst grob geschätzt.' : 'grob geschätzt. Die Schätzung wird mit jedem ausgewerteten Projekt genauer.'}</small>
      </div>
    </aside>
  );

  let inhalt;
  if (schritt === 1) {
    inhalt = (<>
      <h2>Woran soll das Team arbeiten?</h2>
      <p className="lead">Wähle ein vorhandenes Projekt oder lege ein neues an. Fat Man richtet den Projektordner und den Steuerordner für dich ein.</p>
      {projekte === null ? <div className="skelett" /> : (
        <div className="choices" role="radiogroup" aria-label="Projekt">
          {projekte.map((p) => (
            <button key={p.name} className="choice" role="radio" aria-checked={!plan.neu && plan.projekt === p.name} onClick={() => setze({ projekt: p.name, neu: false })}>
              <span className="choice-row"><b>{p.name}</b></span><small>{p.zustand}</small>
            </button>))}
          {!projekte.length ? <p className="empty-ok">Noch keine Projekte. Leg unten dein erstes an.</p> : null}
        </div>)}
      <div className="subhead">Oder neu anlegen</div>
      <div className="newproj">
        <div className="field"><label htmlFor="np">Name des neuen Projekts</label>
          <input id="np" className="input" placeholder="z. B. haushaltsbuch" autoComplete="off" value={plan.neu ? plan.projekt : ''}
            onChange={(e) => { const v = e.target.value.toLowerCase(); setze(v ? { projekt: v, neu: true } : { projekt: projekte?.[0]?.name || '', neu: false }); }} />
        </div>
        <div className="field"><label id="art-l">Projektart</label>
          <div className="seg" role="group" aria-labelledby="art-l">{ARTEN.map(([a, t]) => <button key={a} aria-pressed={plan.art === a} onClick={() => setze({ art: a })}>{t}</button>)}</div>
        </div>
      </div>
      {plan.neu && projektFehler ? <p className="fehlerliste" role="alert">{projektFehler}</p> : null}
    </>);
  } else if (schritt === 2) {
    const karte = (v: Vorlage) => (
      <button key={v.id} className="choice" role="radio" aria-checked={plan.vorlage === v.id} onClick={() => waehleVorlage(v)}>
        <b>{v.name}</b><small>{v.text}{(v as { angepasst?: boolean }).angepasst ? ' Aus deinen Projekten angepasst.' : ''}</small>
        <span className="tags">{(Object.entries(v.rollen) as [RollenArt, number][]).filter(([, n]) => n).map(([r, n]) => <Magnet key={r} rolle={r} label={n > 1 ? `${n} × ${ROLLEN[r].name}` : ROLLEN[r].name} />)}</span>
      </button>);
    inhalt = (<>
      <h2>Wie groß soll das Team sein?</h2>
      <p className="lead">Eine Vorlage ist nur der Anfang. Im nächsten Schritt kannst du jede Rolle anpassen.</p>
      {sv ? (
        <div className={`lern-vorschlag${plan.startvorschlag === sv.id ? ' gewaehlt' : ''}`} data-testid="startvorschlag">
          <Icon n="bulb" />
          <div>
            <b>Aus deinen Projekten gelernt</b>
            <p>Vorschlag aus der Auswertung von {sv.projekt}. {sv.begruendung.slice(0, 2).join(' ')}</p>
            <span className="tags">{instanzen(planAusStartvorschlag(sv, konten).rollen).map((i) => { const z = sv.zuordnung[i.key]; const k = z && konto(z.konto); return <Magnet key={i.key} rolle={i.rolle} label={i.rolle === 'worker' ? i.key : ROLLEN[i.rolle].name} sub={k ? `${k.kurz}${z.modell ? `, ${modellName(z.modell, k.modelle)}` : ''}` : 'offen'} />; })}</span>
          </div>
          {plan.startvorschlag === sv.id ? <span className="pflicht" role="status">Übernommen. Im Schritt Anbieter kannst du alles ändern.</span>
            : <button className="btn btn-primary" onClick={nimmVorschlag}>Vorschlag übernehmen</button>}
        </div>) : null}
      <div className="choices three" role="radiogroup" aria-label="Vorlage">{vorlagen.map(karte)}</div>
      <div className="subhead">Deine Vorlagen</div>
      {eigene.length ? <div className="choices" role="radiogroup" aria-label="Eigene Vorlagen">{eigene.map(karte)}</div>
        : <p className="empty-ok" style={{ margin: 0 }}>Noch keine. Im nächsten Schritt kannst du deine Zusammenstellung als Vorlage speichern.</p>}
    </>);
  } else if (schritt === 3) {
    inhalt = <Rollen plan={plan} aendere={aendereRolle} gespeichert={(v) => { setEigene((e) => [...e.filter((x) => x.name !== v.name), v]); setze({ vorlage: v.id }); }} />;
  } else if (schritt === 4) {
    const hinweis = pruefHinweis(plan);
    inhalt = (<>
      <h2>Wer arbeitet womit?</h2>
      <p className="lead">Für jede Rolle wählst du Anbieter und Modell. Zur Auswahl steht nur, was auf diesem Rechner installiert und angemeldet ist.</p>
      <div className="accounts">{konten.map((k) => (
        <div key={k.id} className={`acc${k.bereit ? '' : ' off'}`} data-konto={k.id}>
          <b>{k.bereit ? <span className="dot ok" /> : <Icon n="lock" />}{k.name}</b>
          <small>{k.bereit ? `angemeldet, ${k.modelle.length} Modelle` : k.grund}{k.anmelden ? (k.anleitung ? `. Anmelden: ${k.anleitung}` : '. Anmelden im Terminal, Anleitung folgt') : ''}</small>
        </div>))}
      </div>
      {!hinweisWeg ? (
        <div className="hint">
          <Icon n="bulb" />
          <p><b>{hinweis ? 'Achtung: ' : 'Vorschlag: '}</b>{hinweis || 'Prüfer und Worker arbeiten bei verschiedenen Anbietern, so wird unabhängig geprüft. Opus für schwierige Logik, Codex für Routinearbeit. Alles lässt sich ändern.'}</p>
          {!hinweis ? <button className="btn" onClick={() => setHinweisWeg(true)}>Verstanden</button> : null}
        </div>) : null}
      <div className="assign">{inst.map((i) => {
        const z = plan.zuordnung[i.key];
        const k = z ? konto(z.konto) : undefined;
        const label = i.rolle === 'worker' ? i.key : ROLLEN[i.rolle].name;
        return (
          <div className="assign-row" key={i.key}>
            <Magnet rolle={i.rolle} label={label} gross />
            <div className="select"><select aria-label={`Anbieter für ${label}`} value={z?.konto || ''} onChange={(e) => {
              const nk = konto(e.target.value as KontoId);
              if (nk) setze({ zuordnung: { ...plan.zuordnung, [i.key]: { konto: nk.id, modell: nk.modelle[0]?.id || '' } } });
            }}>
              {!z ? <option value="">Bitte wählen</option> : null}
              {konten.map((x) => <option key={x.id} value={x.id} disabled={!x.bereit}>{x.name}{x.bereit ? '' : ` – ${x.grund}`}</option>)}
            </select></div>
            <div className="select"><select aria-label={`Modell für ${label}`} value={z?.modell || ''} disabled={!k} onChange={(e) => setze({ zuordnung: { ...plan.zuordnung, [i.key]: { ...z!, modell: e.target.value } } })}>
              {(k?.modelle || []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select></div>
          </div>);
      })}</div>
    </>);
  } else if (schritt === 5) {
    const regler = (feld: 'grenze5' | 'grenzeWoche', label: string) => (
      <input type="range" min={50} max={100} step={5} value={plan[feld]} aria-label={label} style={{ '--p': `${(plan[feld] - 50) * 2}%` } as CSSProperties} onChange={(e) => setze({ [feld]: Number(e.target.value) })} />);
    inhalt = (<>
      <h2>Wann soll das Team bremsen?</h2>
      <p className="lead">So bleibt genug <Begriff k="kontingent" /> übrig, auch für deine eigene Arbeit. Laufende Aufträge werden immer fertig.</p>
      <div className="limits">
        <div className="limit"><div className="limit-top"><b>Keine neuen Aufträge ab</b><output>{plan.grenze5} %</output></div>
          <p>Erreicht ein Konto diesen Stand im <Begriff k="fenster" />, vergibt der Taskmanager keine neuen Aufträge mehr an Rollen auf diesem Konto.</p>
          {regler('grenze5', 'Grenze 5-Stunden-Fenster')}<div className="scale"><span>50 %</span><span>100 %</span></div></div>
        <div className="limit"><div className="limit-top"><b>Dich fragen ab</b><output>{plan.grenzeWoche} % der Woche</output></div>
          <p>Ab diesem Wochenstand wird jeder neue Auftrag zur <Begriff k="stufe2" />: Das Team fragt dich, bevor es weitermacht.</p>
          {regler('grenzeWoche', 'Grenze Woche')}<div className="scale"><span>50 %</span><span>100 %</span></div></div>
        <div className="opt"><div><b>Zusätzlich per Telegram melden</b><small>Fragen erscheinen immer hier im Leitstand. Telegram schickt sie zusätzlich aufs Handy.</small></div>
          <button className="switch" role="switch" aria-checked={plan.telegram} aria-label="Zusätzlich per Telegram melden" onClick={() => setze({ telegram: !plan.telegram })} /></div>
      </div>
    </>);
  } else {
    const v = alleVorlagen.find((x) => x.id === plan.vorlage);
    inhalt = (<>
      <h2>Alles bereit?</h2>
      <p className="lead">Prüf kurz die Angaben. Mit „Team starten“ öffnet Fat Man alle Rollen im Hintergrund und zeigt sie dir in einem Terminalfenster.</p>
      <dl className="sum">
        <div className="sum-row"><dt>Projekt</dt><dd>{plan.projekt}{plan.neu ? ` (neu, ${ARTEN.find(([a]) => a === plan.art)?.[1]})` : ''}</dd></div>
        <div className="sum-row"><dt>Vorlage</dt><dd>{plan.vorlage === 'gelernt' ? 'aus deinen Projekten gelernt' : v ? v.name : 'angepasst'}</dd></div>
        {plan.startvorschlag ? <div className="sum-row"><dt>Lernen</dt><dd>Startvorschlag aus der Auswertung {plan.startvorschlag}. Nach diesem Projekt misst Fat Man, ob die Änderungen gewirkt haben.</dd></div> : null}
        <div className="sum-row"><dt>Team</dt><dd><span className="tags">{inst.map((i) => { const z = plan.zuordnung[i.key]; const k = z && konto(z.konto); return <Magnet key={i.key} rolle={i.rolle} label={i.rolle === 'worker' ? i.key : ROLLEN[i.rolle].name} sub={k ? `${k.kurz}, ${modellName(z.modell, k.modelle)}` : 'offen'} />; })}</span></dd></div>
        <div className="sum-row"><dt>Grenzen</dt><dd>Keine neuen Aufträge ab {plan.grenze5} % im 5-h-Fenster, Rückfrage ab {plan.grenzeWoche} % der Woche</dd></div>
        <div className="sum-row"><dt>Verbrauch</dt><dd>{Object.entries(je).map(([id, x]) => `${konto(id as KontoId)?.name}: ca. ${Math.round(x || 0)} % pro Stunde${verbrauchUnbekannt(id as KontoId) ? ' (noch nicht messbar, vorsichtig geschätzt)' : gemessen(id as KontoId) ? ' (gemessen)' : ''}`).join('; ')}</dd></div>
        <div className="sum-row"><dt>Benachrichtigung</dt><dd>Leitstand{plan.telegram ? ' und Telegram' : ''}</dd></div>
      </dl>
      {fehler.length ? <ul className="fehlerliste" role="alert">{fehler.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {ergebnis ? (
        <div className={`ergebnis ${ergebnis.ok ? 'gut' : 'schlecht'}`} role="status" data-testid="ergebnis">
          <b>{ergebnis.ok ? (ergebnis.trocken ? 'Trockenlauf: Es wurde nichts gestartet.' : 'Das Team startet.') : `Nicht gestartet: ${ergebnis.fehler}`}</b>
          {ergebnis.schritte.length ? <ul>{ergebnis.schritte.map((s) => <li key={s}>{s}</li>)}</ul> : null}
          {ergebnis.ausgabe ? <details><summary>Ausgabe anzeigen</summary><pre>{ergebnis.ausgabe}</pre></details> : null}
          {ergebnis.ok ? <a className="btn" href="#start">Zur Übersicht</a> : null}
        </div>) : null}
    </>);
  }

  return (
    <>
      <div className="wiz-head"><h1>Neue Sitzung</h1><a className="btn btn-quiet" href="#start"><Icon n="x" />Abbrechen</a></div>
      <div className="wiz">
        <nav className="panel steps-panel" aria-label="Schritte">
          <ol className="steps">{SCHRITTE.map((t, i) => (
            <li key={t} aria-current={i + 1 === schritt ? 'step' : undefined} className={i + 1 < schritt ? 'done' : ''}>
              <a href={`#neu/${i + 1}`} className="step-link"><span className="n">{i + 1}</span>{t}</a>
            </li>))}</ol>
        </nav>
        <section className="panel stage" aria-label={`Schritt ${schritt}: ${SCHRITTE[schritt - 1]}`}>
          <div className="stage-body" key={schritt}>{inhalt}</div>
          <div className="stage-foot">
            {schritt > 1 ? <a className="btn" href={`#neu/${schritt - 1}`}><Icon n="left" />Zurück</a> : null}
            <span className="spacer" /><small>Schritt {schritt} von 6</small>
            {schritt < 6 ? (weiterGesperrt ? <button className="btn btn-primary" disabled>Weiter</button> : <a className="btn btn-primary" href={`#neu/${schritt + 1}`}>Weiter</a>)
              : <button className="btn btn-primary btn-big" disabled={startet || fehler.length > 0 || !!ergebnis?.ok} onClick={starten}><Icon n="play" />{startet ? 'Team wird gestartet …' : 'Team starten'}</button>}
          </div>
        </section>
        {tafel}
      </div>
    </>
  );
}

function Rollen({ plan, aendere, gespeichert }: { plan: Plan; aendere: (r: RollenArt, n: number) => void; gespeichert: (v: Vorlage) => void }) {
  const [name, setName] = useState('');
  const [meldung, setMeldung] = useState('');
  const zeile = (r: RollenArt, max: number, pflicht?: boolean) => {
    const n = plan.rollen[r] || 0;
    const label = ROLLEN[r].name;
    const steuer = pflicht ? <span className="pflicht">immer dabei</span>
      : max === 1 ? <button className="switch" role="switch" aria-checked={n === 1} aria-label={`${label} dabei`} onClick={() => aendere(r, n ? 0 : 1)} />
      : (<span className="stepper">
          <button disabled={n <= 1} aria-label={`Einen ${label} weniger`} onClick={() => aendere(r, n - 1)}>−</button>
          <output aria-live="polite">{n}</output>
          <button disabled={n >= max} aria-label={`Einen ${label} mehr`} onClick={() => aendere(r, n + 1)}>+</button>
        </span>);
    return (
      <div className="roleitem" key={r}>
        <Magnet rolle={r} gross />
        <p>{ROLLEN[r].erkl}{r === 'worker' ? <> <Begriff k="worktree">Was ist eine Arbeitskopie?</Begriff></> : null}</p>
        {steuer}
      </div>);
  };
  async function speichern() {
    const r = await sende<Vorlage & { fehler?: string }>('/api/vorlagen', { name, rollen: plan.rollen });
    if (r.ok) { gespeichert(r.daten); setMeldung(`Gespeichert als „${r.daten.name}“.`); setName(''); } else setMeldung(r.daten.fehler || 'Speichern fehlgeschlagen.');
  }
  return (<>
    <h2>Wer ist im Team?</h2>
    <p className="lead">Schalte Rollen dazu oder ab und lege fest, wie viele Worker gleichzeitig arbeiten. Mehr Worker sind schneller, verbrauchen aber mehr.</p>
    <div className="rolelist">{zeile('orchestrator', 1)}{zeile('taskmanager', 1, true)}{zeile('worker', MAX_WORKER)}{zeile('pruefer', 1)}{zeile('tester', 1)}</div>
    <div className="speichern">
      <input className="input" placeholder="Name für eigene Vorlage, z. B. Codex-lastig" aria-label="Name der eigenen Vorlage" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      <button className="btn" disabled={!name.trim()} onClick={speichern}>Als Vorlage speichern</button>
      {meldung ? <span className="pflicht" role="status">{meldung}</span> : null}
    </div>
  </>);
}
