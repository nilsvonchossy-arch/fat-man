// Projektregel P-000 beim Teamstart: Die im Assistenten gewählten Grenzen landen in der CLAUDE.md des Projekts,
// damit die Rollen sie wirklich anwenden (Vorgabe Nils 01.12.2026: 5-h-Fenster bis 100 %, Woche bis 97 %).
import { describe, expect, it } from 'vitest';
import { grenzeAusRegeln } from '../../shared/logik.ts';
import { grenzRegelSetzen, grenzRegelZeile } from '../../server/teamstart.ts';

const VORLAGE = '# p – Einstieg\n\n## Projektspezifische Regeln\n- (noch keine)\n\n## Prüfprofil (node)\nnpm test\n';

describe('Projektregel P-000 aus dem Assistenten', () => {
  const zeile = grenzRegelZeile(100, 97, '2026-12-01');

  it('ersetzt den Platzhalter der Vorlage und wird wie gewählt gelesen', () => {
    const neu = grenzRegelSetzen(VORLAGE, zeile);
    expect(neu).toContain(`## Projektspezifische Regeln\n${zeile}\n\n## Prüfprofil`);
    expect(neu).not.toContain('(noch keine)');
    expect(grenzeAusRegeln(neu)).toMatchObject({ fuenf: 100, stufe2Fuenf: 100, stufe2Woche: 97, quelle: 'projektregel', regel: 'P-000' });
  });

  it('ersetzt eine vorhandene P-000, lässt andere Regeln stehen und ist wiederholbar', () => {
    const mit = grenzRegelSetzen(VORLAGE.replace('- (noch keine)', '- **P-001 Tests:** Abdeckung 90 %.'), grenzRegelZeile(90, 85, '2026-11-30'));
    const zweimal = grenzRegelSetzen(grenzRegelSetzen(mit, zeile), zeile);
    expect(zweimal.match(/P-000/g)).toHaveLength(1);
    expect(zweimal).toContain('- **P-001 Tests:** Abdeckung 90 %.');
    expect(grenzeAusRegeln(zweimal)).toMatchObject({ fuenf: 100, stufe2Woche: 97 });
  });

  it('ohne Regelabschnitt wird er angehängt', () => {
    const neu = grenzRegelSetzen('# p\n\nNur Text.\n', grenzRegelZeile(80, 90, '2026-12-01'));
    expect(neu.endsWith(`## Projektspezifische Regeln\n${grenzRegelZeile(80, 90, '2026-12-01')}\n`)).toBe(true);
    expect(grenzeAusRegeln(neu)).toMatchObject({ fuenf: 80, stufe2Fuenf: 80, stufe2Woche: 90 });
  });
});
