// Hilfe & Glossar (B.9): wie ein Team arbeitet, die häufigsten Abläufe, jeder Fachbegriff in Alltagssprache.
import { useEffect } from 'react';
import type { CSSProperties } from 'react';
import type { RollenArt } from '../../shared/typen.ts';
import { Icon } from './bausteine.tsx';
import { BEGRIFFE, ROLLEN } from './texte.ts';

function Ablaufbild() {
  // Raster: Kästen 200 x 60, Spalten bei x = 20, 300, 580; Zeilen bei y = 24 und 176. Maßstab nahe 1 (max-width im CSS).
  const box = (x: number, y: number, rolle: RollenArt | 'nils', titel: string, unter: string) => (
    <g transform={`translate(${x} ${y})`} style={{ '--c': rolle === 'nils' ? 'var(--ink)' : `var(${ROLLEN[rolle].farbe})` } as CSSProperties}>
      <rect className="ab-box" width="200" height="60" rx="10" />
      <text className="ab-titel" x="16" y="26">{titel}</text>
      <text className="ab-unter" x="16" y="46">{unter}</text>
    </g>
  );
  const pfeil = (d: string) => <path className="ab-pfeil" d={d} markerEnd="url(#ab-spitze)" />;
  return (
    <svg className="ablauf" viewBox="0 0 800 260" role="img" aria-label="Ablauf: Du gibst das Ziel vor. Der Orchestrator plant die Etappen. Der Taskmanager teilt sie in Aufträge und vergibt sie über die Brücke an die Worker. Jeder Worker liefert eine Rückgabe, der Prüfer prüft sie, erst dann zählt der Auftrag im Register als fertig. Fragen der Stufe 2 kommen zu dir zurück.">
      <defs><marker id="ab-spitze" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="ab-spitze" /></marker></defs>
      {box(20, 24, 'nils', 'Du', 'gibst Ziel und Freigaben')}
      {box(300, 24, 'taskmanager', 'Taskmanager', 'teilt in Aufträge')}
      {box(580, 24, 'worker', 'Worker', 'schreiben den Code')}
      {box(20, 176, 'orchestrator', 'Orchestrator', 'plant die Etappen')}
      {box(300, 176, 'tester', 'Register', 'zählt erst nach PASS')}
      {box(580, 176, 'pruefer', 'Prüfer', 'prüft jede Lieferung')}
      {pfeil('M220 54 H296')}
      {pfeil('M500 54 H576')}
      <text className="ab-unter" x="538" y="44" textAnchor="middle">Brücke</text>
      {pfeil('M680 84 V172')}
      {pfeil('M580 206 H504')}
      {pfeil('M400 176 V88')}
      {pfeil('M220 190 L 304 90')}
      <path className="ab-pfeil ab-zurueck" d="M330 84 C 300 114 160 114 120 88" markerEnd="url(#ab-spitze)" />
      <text className="ab-unter" x="30" y="136">Fragen der Stufe 2 kommen zu dir</text>
    </svg>
  );
}

// Dasselbe Ablaufbild als Liste für schmale Bildschirme (dort ist das Bild zu klein zum Lesen).
const ABLAUF_SCHRITTE: [RollenArt | 'nils', string, string][] = [
  ['nils', 'Du', 'gibst das Ziel und die Freigaben vor.'],
  ['orchestrator', 'Orchestrator', 'plant die Etappen.'],
  ['taskmanager', 'Taskmanager', 'teilt sie in Aufträge und vergibt sie über die Brücke.'],
  ['worker', 'Worker', 'schreiben den Code und liefern eine Rückgabe.'],
  ['pruefer', 'Prüfer', 'prüft jede Lieferung.'],
  ['tester', 'Register', 'zählt den Auftrag erst nach PASS als fertig.'],
];

const ABLAEUFE: { titel: string; text: string; link: string; knopf: string }[] = [
  { titel: 'Ein Team starten', text: 'Projekt wählen, Vorlage nehmen, Anbieter je Rolle prüfen, Grenzen setzen, starten. Der Assistent führt dich durch sechs Schritte.', link: '#neu/1', knopf: 'Neue Sitzung' },
  { titel: 'Sehen, wo du gebraucht wirst', text: 'Die Ampel oben in der Übersicht sagt es in einem Satz. Gelb heißt: Eine Rolle fragt dich etwas, rechts unter „Wartet auf dich“ steht was.', link: '#start', knopf: 'Zur Übersicht' },
  { titel: 'Den Fortschritt verfolgen', text: 'Das Auftragsbrett zeigt jeden Auftrag auf seinem Weg bis „Fertig“. Bei einer Rückgabe liest du nach, was erledigt ist und welche Tests liefen.', link: '#brett', knopf: 'Zum Auftragsbrett' },
  { titel: 'Eine Sitzung pausieren', text: 'In der Übersicht die Sitzung aufklappen und „Pause“ wählen. Neue Aufträge warten dann, Laufendes wird fertig. „Fortsetzen“ hebt die Pause auf.', link: '#start', knopf: 'Zur Übersicht' },
  { titel: 'Aus jedem Projekt lernen', text: 'Ist ein Projekt fertig, wertet Fat Man es aus und schlägt die Besetzung für das nächste vor. Unter Lernen siehst du Empfehlungen, gemessene Verbrauchswerte und ob frühere Änderungen gewirkt haben.', link: '#lernen', knopf: 'Zu Lernen' },
  { titel: 'Das Kontingent im Blick behalten', text: 'Unter Kontingente siehst du je Konto den Verlauf und wie schnell es gerade voll wird. Ab der Grenze des Projekts vergibt der Taskmanager keine neuen Aufträge: ohne eigene Projektregel 70 % im 5-h-Fenster (Grundregel 16).', link: '#kontingente', knopf: 'Zu den Kontingenten' },
];

export function Hilfe() {
  useEffect(() => { document.title = 'Hilfe und Glossar – Fat Man'; }, []);
  const begriffe = [
    ...Object.values(BEGRIFFE).map(([n, t]) => ({ n, t })),
    ...Object.values(ROLLEN).map((r) => ({ n: r.name, t: r.erkl })),
  ].sort((a, b) => a.n.localeCompare(b.n, 'de'));
  return (
    <>
      <div className="seite-kopf">
        <div>
          <h1>Hilfe und Glossar</h1>
          <p className="lead">Wie dein Team zusammenarbeitet, die häufigsten Abläufe und jeder Fachbegriff in Alltagssprache.</p>
        </div>
      </div>
      <section className="panel hilfe-block" aria-labelledby="h-ablauf">
        <div className="panel-head"><h2 id="h-ablauf">So arbeitet dein Team</h2></div>
        <div className="ablauf-rahmen"><Ablaufbild /></div>
        <ol className="ablauf-schritte" aria-label="Ablauf in Schritten">
          {ABLAUF_SCHRITTE.map(([rolle, wer, was]) => (
            <li key={wer} style={{ '--c': rolle === 'nils' ? 'var(--ink)' : `var(${ROLLEN[rolle].farbe})` } as CSSProperties}><b>{wer}</b> {was}</li>
          ))}
          <li className="zurueck"><Icon n="ask" /> Fragen der Stufe 2 kommen zu dir zurück.</li>
        </ol>
      </section>
      <div className="hilfe-raster">
        <section className="panel hilfe-block" aria-labelledby="h-wie">
          <div className="panel-head"><h2 id="h-wie">Häufige Abläufe</h2></div>
          <ul className="ablaeufe">
            {ABLAEUFE.map((a) => (
              <li key={a.titel}><h3>{a.titel}</h3><p>{a.text}</p><a className="btn" href={a.link}>{a.knopf}<Icon n="chev" /></a></li>
            ))}
          </ul>
        </section>
        <section className="panel hilfe-block" aria-labelledby="h-glossar">
          <div className="panel-head"><h2 id="h-glossar">Glossar</h2><span className="count">{begriffe.length}</span></div>
          <dl className="glossar">{begriffe.map((b) => <div key={b.n}><dt>{b.n}</dt><dd>{b.t}</dd></div>)}</dl>
        </section>
      </div>
      <section className="panel hilfe-block" aria-labelledby="h-tasten">
        <div className="panel-head"><h2 id="h-tasten">Bedienung mit der Tastatur</h2></div>
        <dl className="glossar tasten">
          <div><dt><kbd>Tab</kbd></dt><dd>Von Bedienelement zu Bedienelement, ein Rahmen zeigt, wo du bist.</dd></div>
          <div><dt><kbd>Enter</kbd> oder <kbd>Leertaste</kbd></dt><dd>Knopf drücken, Sitzung auf- oder zuklappen.</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Eine geöffnete Erklärung schließen.</dd></div>
          <div><dt><kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd></dt><dd>Öffnet den Leitstand von überall, wenn der Fat-Man-Tray läuft.</dd></div>
        </dl>
      </section>
    </>
  );
}
