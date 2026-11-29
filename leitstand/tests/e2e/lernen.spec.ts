// AP11 Lernen im Vorführmodus: Auswertung, Empfehlungen mit Stufe, Teamvorschlag, gemessener Verbrauch, Wirkungskontrolle,
// Startvorschlag im Assistenten und Schutz der neuen Schnittstellen. Reihenfolge: erst lesen, dann verändern.
import { expect, test } from '@playwright/test';

const ohneQuerscroll = async (page: import('@playwright/test').Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const SV = 'csv-tool-20261129-170000';

test.describe('Lernen', () => {
  test('Auswertung, Kennzahlen, Rollen, Empfehlungen und Gelerntes @ipad', async ({ page }) => {
    await page.goto('/?theme=light#lernen');
    await expect(page.getByRole('heading', { level: 1, name: 'Lernen' })).toBeVisible();
    await expect(page.locator('.nav a[aria-current="page"], .nav-schmal a[aria-current="page"]').first()).toHaveText('Lernen');
    await expect(page.getByRole('heading', { name: 'Auswertung csv-tool' })).toBeVisible();
    const kz = page.locator('.kennzahlen');
    await expect(kz).toContainText('8 von 9');
    await expect(kz).toContainText('88 %');
    await expect(kz).toContainText('31 %');
    await expect(page.locator('.rollen-tabelle tbody tr')).toHaveCount(6);
    await expect(page.locator('.rollen-tabelle tr[data-rolle="worker-1"]')).toContainText('1 von 4');
    await expect(page.locator('.rollen-tabelle tr[data-rolle="worker-1"] .anteile i[data-k="unerreichbar"]')).toHaveCount(1);
    await expect(page.locator('.empf')).toHaveCount(5);
    await expect(page.locator('.empf[data-stufe="2"]')).toHaveCount(2);
    await expect(page.locator('.empf[data-id="pruefer-anbieter"] .empf-stand')).toHaveText('übernommen (automatisch)');
    await page.locator('.empf[data-id="muster-pruefer_gleicher_anbieter"] summary').click();
    await expect(page.locator('.empf[data-id="muster-pruefer_gleicher_anbieter"] pre')).toContainText('Regeltext (Vorschlag)');
    await expect(page.locator('.team-vorschlag')).toContainText('Prüfer');
    await expect(page.locator('.team-vorschlag .tags .mag').filter({ hasText: 'Tester' })).toHaveCount(0);
    await expect(page.locator('.kal-tabelle tr[data-schluessel="claude|opus"]')).toContainText('2,4 %');
    await expect(page.locator('.kal-tabelle tr[data-schluessel="codex|gpt-6-luna"]')).toContainText('zu wenig Arbeitszeit');
    await expect(page.locator('.wirkung-liste li[data-status="gewirkt"]')).toContainText('19 → 6 (csv-tool)');
    await expect(page.locator('.muster-liste li')).toHaveCount(2);
    await ohneQuerscroll(page);
  });

  test('Projekt wechseln, unbekanntes und geschütztes Projekt sauber abgefangen', async ({ page }) => {
    await page.goto('/#lernen');
    await page.locator('.seg-projekte a', { hasText: 'fm-probe' }).click();
    await expect(page).toHaveURL(/#lernen\/fm-probe$/);
    await expect(page.getByRole('heading', { name: 'Auswertung fm-probe' })).toBeVisible();
    // Beobachtung (zu wenige Daten): nie „übernimmt Fat Man“, keine Knöpfe, Teamvorschlag sagt ehrlich warum
    const beob = page.locator('.empf[data-id="modell-billiger-claude-opus"]');
    await expect(beob.locator('.stufe')).toHaveText('Beobachtung, noch zu wenige Daten');
    await expect(beob).not.toContainText('übernimmt Fat Man');
    await expect(beob.getByRole('button')).toHaveCount(0);
    await expect(page.locator('.team-vorschlag .begruendung')).toContainText('Nur 2 Lieferungen');
    await expect(page.locator('.team-vorschlag .begruendung')).not.toContainText('Das Team passte');
    await page.goto('/#lernen/jub-trainer');
    await expect(page.getByText('gibt es nicht oder es ist geschützt')).toBeVisible();
  });

  test('Protokoll zeigt die Auswertung', async ({ page }) => {
    await page.goto('/#protokolle/csv-tool/alle');
    await expect(page.getByText('Projekt ausgewertet (Meilenstein), 5 Empfehlungen')).toBeVisible();
  });
});

test.describe('Assistent nutzt das Gelernte', () => {
  test('Startvorschlag übernehmen, gemessene Schätzung, Vermerk beim Start', async ({ page }) => {
    await page.goto('/#neu/1');
    await page.getByRole('radio', { name: /csv-tool/ }).click();
    await page.goto('/#neu/2');
    const karte = page.getByTestId('startvorschlag');
    await expect(karte).toContainText('Aus deinen Projekten gelernt');
    await expect(karte).toContainText('Vorschlag aus der Auswertung von csv-tool');
    await karte.getByRole('button', { name: 'Vorschlag übernehmen' }).click();
    await expect(karte.getByRole('status')).toContainText('Übernommen');
    const tafel = page.locator('.tafel');
    await expect(tafel.locator('.mag').filter({ hasText: 'Prüfer' })).toContainText('Codex');
    await expect(tafel.locator('.mag').filter({ hasText: 'Tester' })).toHaveCount(0);
    await expect(page.locator('.est-row[data-konto="konto2"]')).toContainText('gemessen');
    await expect(tafel).toContainText('aus Messwerten deiner früheren Projekte');
    await page.goto('/#neu/6');
    await expect(page.locator('.sum')).toContainText('aus deinen Projekten gelernt');
    await expect(page.locator('.sum')).toContainText(`Startvorschlag aus der Auswertung ${SV}`);
    await page.getByRole('button', { name: 'Team starten' }).click();
    const erg = page.getByTestId('ergebnis');
    await expect(erg).toContainText('Trockenlauf', { timeout: 60000 });
    await expect(erg).toContainText(`Startvorschlag ${SV} würde vermerkt`);
  });
});

test.describe('Lernen: Entscheidungen von Nils', () => {
  test('Stufe 2 übernehmen, Teamvorschlag verwerfen und zurückholen, Kalibrierung schalten, Änderung zurücknehmen', async ({ page }) => {
    await page.goto('/#lernen');
    const vorlage = page.locator('.empf[data-id="vorlage-standard"]');
    await vorlage.getByRole('button', { name: 'Übernehmen' }).click();
    await expect(vorlage.locator('.empf-stand')).toHaveText('übernommen');
    await expect(page.locator('.lern-meldung')).toHaveText('Übernommen.');
    await expect(vorlage.getByRole('button', { name: 'Übernehmen' })).toHaveCount(0);
    // Teamvorschlag verwerfen und wieder übernehmen
    await page.getByRole('button', { name: 'Vorschlag verwerfen' }).click();
    await expect(page.locator('.sv-stand')).toHaveAttribute('data-status', 'verworfen');
    await page.getByRole('button', { name: 'Vorschlag übernehmen' }).click();
    await expect(page.locator('.sv-stand')).toHaveAttribute('data-status', 'aktiv');
    // Kalibrierung aus und wieder an
    const schalter = page.getByRole('switch', { name: 'Gemessene Werte im Assistenten nutzen' });
    await schalter.click();
    await expect(schalter).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('.lern-meldung')).toContainText('Startwerten');
    await schalter.click();
    await expect(schalter).toHaveAttribute('aria-checked', 'true');
    // Änderung zurücknehmen
    const tester = page.locator('.wirkung-liste li', { hasText: 'Ohne Tester starten' });
    await tester.getByRole('button', { name: 'Zurücknehmen' }).click();
    await expect(tester).toHaveAttribute('data-status', 'zurueckgenommen');
    await expect(tester.getByRole('button', { name: 'Zurücknehmen' })).toHaveCount(0);
  });

  test('Neu auswerten meldet sich', async ({ page }) => {
    await page.goto('/#lernen');
    await page.getByRole('button', { name: 'Neu auswerten' }).click();
    await expect(page.locator('.lern-meldung')).toHaveText('csv-tool neu ausgewertet.');
  });
});

test('Schutz der Lernen-Schnittstellen', async ({ request }) => {
  expect((await request.get('/api/lernen?projekt=jub-trainer')).status()).toBe(404);
  expect((await request.get('/api/lernen?projekt=../etc')).status()).toBe(404);
  expect((await request.get('/api/lernen', { headers: { Origin: 'https://boese.example' } })).status()).toBe(403);
  expect((await request.post('/api/lernen/entscheiden', { data: { projekt: 'csv-tool', empfehlung: 'tester-weg', entscheidung: 'verwerfen' } })).status()).toBe(403);
  expect((await request.post('/api/lernen/kalibrierung', { headers: { 'X-Fat-Man': '1' }, data: { an: 'ja' } })).status()).toBe(400);
  expect((await request.post('/api/lernen/entscheiden', { headers: { 'X-Fat-Man': '1' }, data: { projekt: 'csv-tool', empfehlung: 'gibt-es-nicht', entscheidung: 'uebernehmen' } })).status()).toBe(400);
  expect((await request.post('/api/lernen/zuruecknehmen', { headers: { 'X-Fat-Man': '1' }, data: { aenderung: 'x' } })).status()).toBe(400);
  const l = await (await request.get('/api/lernen')).json();
  expect(l.projekte).toEqual(['csv-tool', 'fm-probe']);
  expect(Object.keys(l).sort()).toEqual(['auswertung', 'entschieden', 'projekte', 'wissen']);
});
