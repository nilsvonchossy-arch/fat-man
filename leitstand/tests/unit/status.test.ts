// Registerstatus als Freitext und Anbieter je Modell: gleiche Regeln wie werkzeuge/wsl/fm_lernen.py (Echtdaten-Probe 30.11.).
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { anbieterVon, istFertigStatus, pruefHinweis, spalteAus } from '../../shared/logik.ts';
import type { Spalte } from '../../shared/typen.ts';

describe('Registerstatus: gleiche Fälle wie die Python-Auswertung', () => {
  it('tests/gemeinsam/status-faelle.json', () => {
    const datei = path.resolve(import.meta.dirname, '..', '..', '..', 'tests', 'gemeinsam', 'status-faelle.json');
    const { faelle } = JSON.parse(fs.readFileSync(datei, 'utf8')) as { faelle: { status: string; fertig: boolean; spalte: Spalte }[] };
    expect(faelle.length).toBeGreaterThanOrEqual(20);
    for (const c of faelle) {
      expect({ status: c.status, fertig: istFertigStatus(c.status), spalte: spalteAus(c.status) }).toEqual({ status: c.status, fertig: c.fertig, spalte: c.spalte });
    }
  });
});

describe('Anbieter hinter Konto und Modell', () => {
  it('Antigravity mit Claude-Modell ist Claude; Prüfhinweis erkennt das', () => {
    expect(anbieterVon('agy', 'claude-opus-x-thinking')).toBe('claude');
    expect(anbieterVon('agy', 'gemini-3.8-flash-high')).toBe('gemini');
    expect(anbieterVon('codex', 'gpt-6.2-sol')).toBe('codex');
    const plan = { rollen: { orchestrator: 0, taskmanager: 1, worker: 1, pruefer: 1, tester: 0 },
      zuordnung: { taskmanager: { konto: 'konto2' as const, modell: 'sonnet' }, 'worker-1': { konto: 'agy' as const, modell: 'claude-opus-x-thinking' }, pruefer: { konto: 'konto2' as const, modell: 'sonnet' } } };
    expect(pruefHinweis(plan)).toContain('selben Anbieter');
  });
});
