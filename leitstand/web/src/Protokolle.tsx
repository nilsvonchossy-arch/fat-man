// Protokolle (Etappe U5): was die Brücke getan hat, in Klartext, neueste zuerst. Filter stehen in der Adresse.
import { useEffect, useState } from 'react';
import type { Ereignis, EreignisArt, Lage, Projekt } from '../../shared/typen.ts';
import { Begriff, Icon, Magnet, ProjektWahl, Suche } from './bausteine.tsx';
import { rolleAusName } from './Brett.tsx';
import { useHole } from './daten.ts';
import { EREIGNIS_ARTEN } from './texte.ts';

const ICON: Record<EreignisArt, string> = { auftrag: 'check', rueckgabe: 'doc', commit: 'commit', problem: 'warn', pause: 'pause', sonst: 'dot' };

function tagName(t: number, jetzt: Date): string {
  const d = new Date(t * 1000);
  const heute = new Date(jetzt); heute.setHours(0, 0, 0, 0);
  const tag = new Date(d); tag.setHours(0, 0, 0, 0);
  const diff = Math.round((heute.getTime() - tag.getTime()) / 86400000);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Gestern';
  return d.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit' });
}

export function Protokolle({ lage, teil, jetzt }: { lage: Lage | null; teil: string[]; jetzt: Date }) {
  const projekte = useHole<Projekt[]>('/api/projekte', 30000);
  const projekt = teil[1] && teil[1] !== 'alle' ? teil[1] : '';
  const art = (EREIGNIS_ARTEN.find((a) => a.id === teil[2])?.id || 'alle') as 'alle' | EreignisArt;
  const [suche, setSuche] = useState('');
  const q = suche.trim().toLowerCase();
  const prot = useHole<Ereignis[]>(`/api/protokoll${projekt ? `?projekt=${encodeURIComponent(projekt)}` : ''}`, 5000);
  useEffect(() => { document.title = 'Protokolle – Fat Man'; }, []);
  const namen = projekte.daten?.map((p) => p.name) || lage?.sitzungen.map((s) => s.projekt) || [];
  const laufend = lage?.sitzungen.map((s) => s.projekt) || [];
  const liste = (prot.daten || []).filter((e) => (art === 'alle' || e.art === art) && (!q || `${e.text} ${e.task ?? ''} ${e.wer ?? ''} ${e.projekt}`.toLowerCase().includes(q)));
  const ziel = (p: string, a: string) => `#protokolle/${encodeURIComponent(p || 'alle')}/${a}`;

  const gruppen: { tag: string; eintraege: Ereignis[] }[] = [];
  for (const e of liste) {
    const tag = tagName(e.t, jetzt);
    const g = gruppen[gruppen.length - 1];
    if (g?.tag === tag) g.eintraege.push(e); else gruppen.push({ tag, eintraege: [e] });
  }

  return (
    <>
      <div className="seite-kopf">
        <div>
          <h1>Protokolle</h1>
          <p className="lead">Was die <Begriff k="bruecke">Brücke</Begriff> zwischen den Rollen getan hat: Aufträge, Rückgaben, Commits und Probleme. Neueste zuerst.</p>
        </div>
      </div>
      <div className="filterleiste">
        <ProjektWahl namen={namen} laufend={laufend} aktiv={projekt} alle href={(n) => ziel(n, art)} />
        <div className="seg" role="group" aria-label="Art">
          {EREIGNIS_ARTEN.map((a) => <a key={a.id} href={ziel(projekt, a.id)} aria-current={a.id === art ? 'page' : undefined}>{a.name}</a>)}
        </div>
        <Suche wert={suche} setze={setSuche} label="Protokoll durchsuchen" platzhalter="Text, Auftrag oder Rolle" />
      </div>
      <section className="panel protokoll" aria-label="Ereignisse" aria-busy={prot.laedt && !prot.daten}>
        {prot.laedt && !prot.daten ? <div className="skelett-text"><span /><span /><span /><span /></div>
          : prot.fehler === 'nicht gefunden' ? <p className="zustand-fehler">Das Projekt „{projekt}“ gibt es nicht oder es ist geschützt. <a href="#protokolle">Alle Projekte zeigen</a></p>
          : prot.fehler && !prot.daten ? <p className="zustand-fehler">Der Leitstand-Server antwortet gerade nicht. Die Liste lädt von selbst neu.</p>
          : !liste.length ? <p className="zustand-leer">{q ? `Keine Einträge zu „${suche.trim()}“.` : art === 'alle' ? 'Noch keine Ereignisse. Sobald der Taskmanager Aufträge über die Brücke vergibt, steht hier jeder Schritt.' : 'Keine Ereignisse dieser Art.'}</p>
          : gruppen.map((g) => (
            <div key={g.tag} className="tag-gruppe">
              <h2>{g.tag}</h2>
              <ol>
                {g.eintraege.map((e, i) => {
                  const r = rolleAusName(e.wer === 'Prüfer' ? 'pruefer' : e.wer);
                  return (
                    <li key={`${e.t}-${i}`} className="ereignis" data-art={e.art}>
                      <time dateTime={new Date(e.t * 1000).toISOString()}>{new Date(e.t * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</time>
                      <span className="ereignis-icon"><Icon n={ICON[e.art]} /><span className="sr">{EREIGNIS_ARTEN.find((a) => a.id === e.art)?.name}</span></span>
                      <span className="ereignis-text">{e.text}{!projekt ? <span className="ereignis-projekt">{e.projekt}</span> : null}</span>
                      <span className="ereignis-wer">
                        {r ? <Magnet rolle={r} label={e.wer || ''} /> : e.wer ? <span className="zettel-an">{e.wer}</span> : null}
                        {e.task && e.art === 'rueckgabe' ? <a className="zettel-link" href={`#brett/${encodeURIComponent(e.projekt)}/${encodeURIComponent(e.task)}`}>Rückgabe lesen</a> : null}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
      </section>
      <p className="fussnote">Quelle: bruecke/ereignisse.jsonl im Steuerordner. Die Liste lädt alle 5 Sekunden neu und zeigt höchstens die letzten 300 Einträge.</p>
    </>
  );
}
