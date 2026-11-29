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
  pause: ['Pause', 'Das Team nimmt keine neuen Aufträge an. Was gerade läuft, wird fertig. Die Rollen bleiben offen, Fortsetzen geht jederzeit.'],
  register: ['Register', 'Die Liste aller Aufträge eines Projekts (tasks.json). Nur der Taskmanager schreibt sie. Das Auftragsbrett zeigt sie als Spalten.'],
  rueckgabe: ['Rückgabe', 'Der Bericht einer Rolle zu ihrem Auftrag: was erledigt ist, welche Tests liefen, was offen bleibt.'],
  bruecke: ['Brücke', 'Der Bote zwischen Taskmanager und den anderen Rollen. Sie stellt Aufträge zu, sammelt Rückgaben ein und schreibt das Protokoll.'],
  commit: ['Commit', 'Ein gespeicherter Arbeitsstand im Projekt (Git). Jeder Worker committet auf seinem eigenen Zweig.'],
  pruefung: ['Prüfung', 'Eine Lieferung zählt erst, wenn der Prüfer sie unabhängig geprüft hat (PASS).'],
  tempo: ['Tempo', 'Wie schnell das 5-h-Fenster gerade voll wird, gemessen über die letzte Stunde. Eine Schätzung, keine Garantie.'],
  stufe1: ['Stufe 1', 'Eine kleine, rücknehmbare Anpassung, die Fat Man selbst übernimmt und protokolliert, etwa die Verbrauchsschätzung oder den Teamvorschlag für den nächsten Start. Im Bereich Lernen kannst du sie zurücknehmen.'],
  lernen: ['Lernen', 'Nach jedem Projekt wertet Fat Man ohne KI aus, was passiert ist: Durchsatz, Nacharbeit, Leerlauf, Verbrauch. Daraus schlägt er die Besetzung für das nächste Projekt vor und misst, ob frühere Änderungen gewirkt haben.'],
  grenze: ['Grenze', 'Ab diesem Verbrauch im 5-h-Fenster vergibt der Taskmanager keine neuen Aufträge an Rollen auf dem Konto. Ohne eigene Projektregel (z. B. P-001 in der CLAUDE.md des Projekts) gilt Grundregel 16: 70 %.'],
};

/** Spalten des Auftragsbretts: Reihenfolge = Weg eines Auftrags. */
export const SPALTEN: { id: import('../../shared/typen.ts').Spalte; name: string; leer: string }[] = [
  { id: 'offen', name: 'Offen', leer: 'Kein offener Auftrag.' },
  { id: 'arbeit', name: 'In Arbeit', leer: 'Gerade arbeitet niemand an einem Auftrag.' },
  { id: 'pruefung', name: 'In Prüfung', leer: 'Nichts wartet auf den Prüfer.' },
  { id: 'blockiert', name: 'Blockiert', leer: 'Nichts blockiert.' },
  { id: 'fertig', name: 'Fertig', leer: 'Noch nichts abgenommen.' },
];

export const EREIGNIS_ARTEN: { id: 'alle' | import('../../shared/typen.ts').EreignisArt; name: string }[] = [
  { id: 'alle', name: 'Alle' }, { id: 'auftrag', name: 'Aufträge' }, { id: 'rueckgabe', name: 'Rückgaben' },
  { id: 'commit', name: 'Commits' }, { id: 'problem', name: 'Probleme' }, { id: 'pause', name: 'Pausen' },
];

export const SCHRITTE = ['Projekt', 'Vorlage', 'Rollen', 'Anbieter & Modell', 'Grenzen', 'Zusammenfassung'];

export const ZUSTAND_TEXT = { arbeitet: 'arbeitet', wartet: 'wartet', fragt: 'fragt dich', unerreichbar: 'nicht erreichbar', kontingent: 'Kontingent erschöpft', pause: 'pausiert', aus: 'läuft nicht', unbekannt: 'unbekannt' } as const;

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
