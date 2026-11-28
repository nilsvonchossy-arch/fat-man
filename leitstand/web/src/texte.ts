// Alle Texte zentral (Deutsch). Englisch kann später als zweite Tabelle dazukommen (B.9 Sprache).
import type { RollenArt } from '../../shared/typen.ts';

export const ROLLEN: Record<RollenArt, { name: string; farbe: string; erkl: string }> = {
  orchestrator: { name: 'Orchestrator', farbe: '--r-orch', erkl: 'Behält das große Ziel im Blick, plant die Etappen und trifft technische Grundentscheidungen. Gibt selbst keine Aufträge an Worker.' },
  taskmanager: { name: 'Taskmanager', farbe: '--r-task', erkl: 'Deine Anlaufstelle im Team. Verteilt die Aufträge an die Worker und führt das Auftragsbrett.' },
  worker: { name: 'Worker', farbe: '--r-work', erkl: 'Schreibt den Code. Jeder Worker arbeitet in seiner eigenen Arbeitskopie, damit sich niemand in die Quere kommt.' },
  pruefer: { name: 'Prüfer', farbe: '--r-pruef', erkl: 'Prüft jede Lieferung unabhängig, bevor sie zählt. Am besten bei einem anderen Anbieter als die Worker.' },
  tester: { name: 'Tester', farbe: '--r-test', erkl: 'Probiert das Ergebnis aus wie ein echter Nutzer, zum Beispiel im Browser.' },
};

export const BEGRIFFE: Record<string, [string, string]> = {
  kontingent: ['Kontingent', 'Wie viel du bei einem Anbieter nutzen darfst. Claude zählt ein 5-Stunden-Fenster und eine Woche; ist es voll, muss das Team warten.'],
  fenster: ['5-h-Fenster', 'Claude-Nutzung zählt in Fenstern von fünf Stunden. Danach beginnt das Fenster neu.'],
  stufe2: ['Stufe 2', 'Eine Entscheidung, die nur du treffen darfst, etwa eine Installation. Das Team fragt dich und wartet.'],
  worktree: ['Arbeitskopie', 'Ein eigener Ordner mit dem Projekt für genau einen Worker. Fachwort: Worktree.'],
  auftrag: ['Auftrag', 'Ein kleines, prüfbares Arbeitspaket, z. B. „Funktion schreiben und testen“. Das Auftragsbrett zeigt alle.'],
  herdr: ['herdr', 'Das Programm, in dem die Rollen deines Teams im Hintergrund laufen. Du brauchst es nicht selbst zu bedienen.'],
};

export const SCHRITTE = ['Projekt', 'Vorlage', 'Rollen', 'Anbieter & Modell', 'Grenzen', 'Zusammenfassung'];

export const ZUSTAND_TEXT = { arbeitet: 'arbeitet', wartet: 'wartet', fragt: 'fragt dich', pause: 'pausiert', aus: 'läuft nicht', unbekannt: 'unbekannt' } as const;

export function rollenLabel(name: string, rolle: RollenArt): string {
  return rolle === 'worker' ? name : ROLLEN[rolle].name;
}

/** Rollennamen aus dem Teamstart sind ASCII (pruefer); angezeigt wird Deutsch. */
export function anzeigeName(name: string): string {
  return name === 'pruefer' ? 'Prüfer' : name;
}

/** Anzeige eines Modells: CLI-Kennung → lesbarer Name (aus der Kontoliste, sonst Kennung). */
export function modellName(id: string | null, modelle: { id: string; name: string }[] = []): string {
  if (!id) return 'Standard';
  return modelle.find((m) => m.id === id)?.name || id.charAt(0).toUpperCase() + id.slice(1);
}
