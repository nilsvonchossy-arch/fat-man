// Gemeinsame Datentypen für Server und Oberfläche (nur Typen, werden beim Ausführen entfernt).

export type RollenArt = 'orchestrator' | 'taskmanager' | 'worker' | 'pruefer' | 'tester';
/** agy = Gemini über die Antigravity CLI (Google-Konto); gemini = Gemini CLI (für private Konten von Google eingestellt). */
export type KontoId = 'konto1' | 'konto2' | 'codex' | 'agy' | 'gemini';
/** Zustand einer Rolle aus Sicht von Nils (abgeleitet aus herdr/Brücke).
 *  unerreichbar: Eingabe kommt nicht an (z. B. Codex in „Agent command center“); kontingent: Anbieter-Limit erreicht. */
export type RollenZustand = 'arbeitet' | 'wartet' | 'fragt' | 'unerreichbar' | 'kontingent' | 'pause' | 'aus' | 'unbekannt';
export type SitzungsZustand = 'laeuft' | 'wartet' | 'pausiert' | 'steht';

export interface Mitglied {
  name: string;          // z. B. worker-1
  rolle: RollenArt;
  konto: KontoId;
  modell: string | null; // Modell-Kennung wie an die CLI übergeben (opus, gpt-6.2-sol …); null = Standard der Rolle
  zustand: RollenZustand;
  was: string;           // Klartextzeile „Was passiert gerade?“
  hinweis?: string | null; // was zu tun ist (von der Brücke), z. B. bei „nicht erreichbar“
}

/** Kontingentgrenze, die für ein Projekt gilt: Projektregel in CLAUDE.md (z. B. P-001), sonst Grundregel 16. */
export interface Grenze {
  fuenf: number;         // keine neuen Aufträge ab x % im 5-h-Fenster
  stufe2Fuenf: number;   // Stufe 2 ab x % im 5-h-Fenster
  stufe2Woche: number;   // Stufe 2 ab x % der Woche
  quelle: 'projektregel' | 'standard';
  regel: string;         // „P-001“ oder „Grundregel 16“
  text?: string;         // Wortlaut der Projektregel (gekürzt)
}

export interface Sitzung {
  projekt: string;
  /** Pause von Nils über den Leitstand (bruecke/pause.json): keine neuen Aufträge. */
  pausiert?: boolean;
  pauseSeit?: string | null; // ISO-Zeit aus pause.json, nur während der Pause
  seit: string | null;   // ISO-Zeit des Teamstarts
  zustand: SitzungsZustand;
  fertig: number;        // erledigte Aufträge laut Register
  gesamt: number;
  team: Mitglied[];
  grenze?: Grenze;       // fehlt bei älteren Servern: dann gilt der Standard
}

export interface Frage {
  id: string;
  projekt: string;
  von: string;           // Rollenname
  text: string;
  /** unerreichbar = keine Frage der Rolle, sondern Nils muss im Fenster der Rolle etwas tun. */
  art?: 'unerreichbar';
  /** Offene Entscheidungen aus <steuer>/entscheidungen-offen.md (Klartext des Taskmanagers), falls vorhanden. */
  entscheidungen?: string;
}

export interface Modell { id: string; name: string }

export interface Konto {
  id: KontoId;
  name: string;
  kurz: string;
  anbieter: 'claude' | 'codex' | 'gemini';
  bereit: boolean;
  grund?: string;        // warum nicht wählbar
  anmelden?: boolean;    // Hinweis „Anmelden“ zeigen
  anleitung?: string;    // wie man sich anmeldet (kurz, z. B. Doppelklick auf …)
  modelle: Modell[];
  fuenfStunden: number | null;
  woche: number | null;
  fuenfReset: number | null; // Unix-Sekunden
  geschaetzt: boolean;
}

export interface Lage {
  zeit: string;
  herdr: boolean;        // herdr-Sitzung erreichbar
  demo: boolean;
  sitzungen: Sitzung[];
  fragen: Frage[];
  konten: Konto[];
}

export interface Projekt { name: string; zustand: string }

export type Rollenzahl = Record<RollenArt, number>;

export interface Zuordnung { konto: KontoId; modell: string }

export interface Vorlage { id: string; name: string; text: string; rollen: Rollenzahl; eigene?: boolean }

export interface Plan {
  projekt: string;
  neu: boolean;
  art: 'node' | 'python' | 'web' | 'allgemein';
  vorlage: string;
  rollen: Rollenzahl;
  zuordnung: Record<string, Zuordnung>;
  grenze5: number;       // keine neuen Aufträge ab x % im 5-h-Fenster
  grenzeWoche: number;   // Stufe 2 ab x % der Woche
  telegram: boolean;
}

export interface StartErgebnis { ok: boolean; trocken: boolean; schritte: string[]; ausgabe: string; fehler?: string }

/* ---------- Auftragsbrett (U2) ---------- */
export type Spalte = 'offen' | 'arbeit' | 'pruefung' | 'fertig' | 'blockiert';
export interface BrettAuftrag {
  id: string;
  titel: string;
  status: string;        // Rohwert aus dem Register
  spalte: Spalte;
  an: string | null;     // zugewiesene Rolle
  commit: string | null;
  rueckgabe: boolean;    // <steuer>/rueckgaben/<id>.md liegt vor
}
export interface Brett { projekt: string; stand: string | null; auftraege: BrettAuftrag[] }
export interface Rueckgabe { projekt: string; id: string; text: string; gekuerzt: boolean; stand: string | null }

/* ---------- Kontingent-Verlauf (U2) ---------- */
export interface VerlaufPunkt { t: number; fuenf: number | null; woche: number | null } // t = Unix-Sekunden
export interface KontoVerlauf { konto: KontoId; name: string; punkte: VerlaufPunkt[]; fuenfReset: number | null; wocheReset: number | null }

/* ---------- Protokoll (U5) ---------- */
export type EreignisArt = 'auftrag' | 'rueckgabe' | 'commit' | 'problem' | 'pause' | 'sonst';
export interface Ereignis { t: number; projekt: string; art: EreignisArt; text: string; wer: string | null; task: string | null }
