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
  stillstand?: Stillstand | null; // Weckruf der Brücke (bruecke/weckruf.json), nur solange das Team trotz offener Aufträge steht
}

/** Stillstand trotz offener Aufträge, wie ihn die Brücke sieht (fm_weckruf.py). Zeiten als ISO. */
export interface Stillstand {
  seit: string;
  grund: string;         // z. B. „alle Konten mit Rollen über der Grenze 90 %“ oder „taskmanager zeigt einen Dialog“
  naechster: string | null; // nächster Weckruf an den Taskmanager
  weckrufe: number;      // Weckrufe in diesem Stillstand
  erinnert: string | null; // wann Fat Man Nils erinnert hat
  offen: number;         // offene Aufträge im Register
}

export interface Frage {
  id: string;
  projekt: string;
  von: string;           // Rollenname
  text: string;
  /** unerreichbar = keine Frage der Rolle, sondern Nils muss im Fenster der Rolle etwas tun. */
  art?: 'unerreichbar' | 'stillstand';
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
  /** Kennung des Startvorschlags aus einer Auswertung (AP11), wenn Nils ihn übernommen hat: Grundlage der Wirkungskontrolle. */
  startvorschlag?: string;
}

/* ---------- Lernen (AP11): Auswertung, Empfehlungen, Wissen über Projekte ---------- */
export interface KalibrierWert { pro_stunde: number | null; arbeit_h: number; projekte: number } // je Arbeitsstunde und Rolle
export interface Kalibrierung { stand?: string; werte: Record<string, KalibrierWert> }
export interface Startvorschlag {
  id: string; projekt: string; zeit: string; rollen: Rollenzahl;
  zuordnung: Record<string, { konto: KontoId; modell: string | null }>;
  begruendung: string[]; status: 'aktiv' | 'verworfen' | 'zurueckgenommen' | 'unveraendert'; verworfen?: string[];
}
export interface Messung { projekt: string; wert: number | null; zeit: string; status: 'gewirkt' | 'ohne_wirkung' | 'offen' }
export interface Aenderung {
  id: string; quelle: 'auto' | 'nils'; empfehlung: string; art: string; stufe: number; titel: string; projekt: string; zeit: string;
  ziel: { kennzahl: string; richtung: 'sinken' | 'steigen'; ausgangswert: number | null } | null;
  status: 'aktiv' | 'gewirkt' | 'ohne_wirkung' | 'zurueckgenommen'; messungen: Messung[];
}
export interface Muster { schluessel: string; titel: string; projekte: string[]; anzahl: number; kandidat: string | null; entwurf: string }
export interface Wissen {
  projekte: { id: string; projekt: string; zeit: string; probleme: string[] }[];
  kalibrierung: Kalibrierung; startvorschlag: Startvorschlag | null; aenderungen: Aenderung[];
  entscheidungen: Record<string, unknown>; vorlagen: Partial<Record<string, Rollenzahl>>; muster: Muster[];
}
export interface Empfehlung {
  id: string; art: 'start' | 'hinweis' | 'kandidat' | 'vorlage'; stufe: 0 | 1 | 2; sicherheit: 'empfehlung' | 'beobachtung';
  titel: string; text: string; belege: Record<string, unknown>; kandidat?: string; entwurf?: string;
}
export interface RolleKennzahl {
  name: string; art: RollenArt; konto: KontoId; anbieter: string; modell: string; auftraege: number; geliefert: number;
  tasks: number; tasks_nacharbeit: number; runden: number; fail: number; dauer_median_min: number | null;
  anteile: Partial<Record<'arbeitet' | 'wartet' | 'fragt' | 'unerreichbar' | 'kontingent' | 'aus', number>>; punkte: number | null; pro_stunde: number | null;
}
export interface Summe {
  auftraege: number; geliefert: number; tasks_geliefert: number; tasks_nacharbeit: number;
  erstanlauf_quote: number | null; leerlauf_worker: number | null; punkte_gesamt: number | null; punkte_je_auftrag: number | null;
  schlange_median_min?: number | null; fliessband_pruef_median_min?: number | null; fliessband_naechster_median_min?: number | null;
  ziel_blockiert?: number; nicht_erreichbar?: number; register?: { gesamt: number; fertig: number };
}
export interface Auswertung {
  id: string; projekt: string; zeit: string; anlass: string;
  zeitraum: { von: string | null; bis: string | null; laufzeit_h: number; aktiv_h: number };
  summe: Summe;
  rollen: Record<string, RolleKennzahl>;
  regeln: Record<string, number | null>; probleme: string[]; empfehlungen: Empfehlung[];
  teamvorschlag: { rollen: Rollenzahl; zuordnung: Record<string, { konto: KontoId; modell: string | null }>; begruendung: string[]; veraendert: boolean };
  wirkung: { id: string; titel: string; kennzahl: string; ausgangswert: number | null; wert: number | null; status: Messung['status'] }[];
  grenze: { fuenf: number; regel: string };
}
export interface LernenAntwort {
  projekte: string[];          // Projekte mit Auswertung, neueste zuerst
  auswertung: Auswertung | null;
  wissen: Wissen;
  entschieden: Record<string, 'uebernehmen' | 'verwerfen'>; // Empfehlung -> Entscheidung von Nils (für diese Auswertung)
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
