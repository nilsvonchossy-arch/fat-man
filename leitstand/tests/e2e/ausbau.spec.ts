// Ausbau AP10: neue Bereiche, Pause, Navigation auf schmalen Bildschirmen und Schutz der neuen Schnittstellen (Demo-Server).
import { expect, test } from '@playwright/test';

const ohneQuerscroll = async (page: import('@playwright/test').Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test.describe('Auftragsbrett', () => {
  test('Spalten aus dem Register, Rückgabe lesen, Auswahl in der Adresse @ipad', async ({ page }) => {
    await page.goto('/?theme=light#brett/csv-tool');
    await expect(page.getByRole('heading', { level: 1, name: 'Auftragsbrett' })).toBeVisible();
    const spalte = (id: string) => page.locator(`.spalte[data-spalte="${id}"]`);
    await expect(spalte('fertig').locator('.zettel')).toHaveCount(4);
    await expect(spalte('pruefung').locator('.zettel')).toHaveCount(1);
    await expect(spalte('arbeit').locator('.zettel')).toHaveCount(2);
    await expect(spalte('offen').locator('.zettel')).toHaveCount(1);
    await expect(spalte('blockiert').locator('.zettel')).toContainText('wartet auf Nils');
    await spalte('pruefung').getByRole('link', { name: 'Rückgabe lesen' }).click();
    await expect(page).toHaveURL(/#brett\/csv-tool\/T-005$/);
    await expect(page.getByRole('heading', { name: 'Rückgabe T-005', exact: true })).toBeVisible();
    await expect(page.locator('.rueck-text')).toContainText('npm test: 24 bestanden');
    await page.getByRole('link', { name: 'Rückgabe schließen' }).click();
    await expect(page.locator('.rueck')).toHaveCount(0);
    await ohneQuerscroll(page);
  });

  test('Projekt wechseln, unbekanntes und geschütztes Projekt sauber abgefangen', async ({ page }) => {
    await page.goto('/#brett');
    await expect(page.locator('.seg-projekte a[aria-current="page"]')).toHaveText(/csv-tool/);
    await page.locator('.seg-projekte a', { hasText: 'fm-probe' }).click();
    await expect(page.locator('.zettel')).toHaveCount(3);
    await page.goto('/#brett/jub-trainer');
    await expect(page.getByText('gibt es nicht oder es ist geschützt')).toBeVisible();
  });
});

test.describe('Kontingente', () => {
  test('Verlauf mit Grenzlinie, Tempo als Schätzung, Zeitraum in der Adresse', async ({ page }) => {
    await page.goto('/?theme=dark#kontingente');
    await expect(page.getByRole('heading', { level: 1, name: 'Kontingente' })).toBeVisible();
    const k2 = page.locator('.konto-karte').filter({ has: page.getByRole('heading', { name: 'Claude Konto 2' }) });
    await expect(k2.locator('svg.kurve path.serie.fuenf')).toHaveAttribute('d', /^M/);
    await expect(k2.locator('.grenze-text')).toHaveText('Grenze 70 %');
    await expect(k2.locator('.werte')).toContainText('10 % pro Stunde');
    await expect(k2.locator('.werte')).toContainText('vor dem Neustart des Fensters nicht erreicht');
    await expect(page.locator('.ohne-messung')).toContainText('Claude Konto 1');
    await page.getByRole('link', { name: '7 Tage' }).click();
    await expect(page).toHaveURL(/#kontingente\/7$/);
    await k2.locator('details summary').click();
    await expect(k2.locator('table tbody tr').first()).toBeVisible();
    await ohneQuerscroll(page);
  });
});

test.describe('Protokolle', () => {
  test('Klartext je Tag, Filter nach Art und Projekt in der Adresse', async ({ page }) => {
    await page.goto('/#protokolle');
    await expect(page.locator('.ereignis').first()).toBeVisible();
    await expect(page.locator('.tag-gruppe h2').first()).toHaveText('Heute');
    await expect(page.getByText('Auftrag T-006 für worker-1 angenommen')).toBeVisible();
    await page.getByRole('link', { name: 'Probleme' }).click();
    await expect(page).toHaveURL(/#protokolle\/alle\/problem$/);
    await expect(page.locator('.ereignis[data-art="problem"]').first()).toBeVisible();
    await expect(page.locator('.ereignis:not([data-art="problem"])')).toHaveCount(0);
    await page.getByRole('group', { name: 'Projekt' }).getByRole('link', { name: /^fm-probe/ }).click();
    await expect(page).toHaveURL(/#protokolle\/fm-probe\/problem$/);
    await expect(page.locator('.ereignis')).toHaveCount(3);
    await expect(page.locator('.ereignis').filter({ hasText: 'Prüfer fragt etwas' })).toHaveCount(1);
    await expect(page.locator('.ereignis').filter({ hasText: 'Auftrag T2 nicht zugestellt: worker-2 ist nicht erreichbar' })).toHaveCount(1);
  });

  test('Rückgabe aus dem Protokoll öffnet das Brett', async ({ page }) => {
    await page.goto('/#protokolle/csv-tool/rueckgabe');
    await page.getByRole('link', { name: 'Rückgabe lesen' }).first().click();
    await expect(page).toHaveURL(/#brett\/csv-tool\/T-005$/);
  });
});

test.describe('Hilfe und Steuerung', () => {
  test('Hilfe mit Ablaufbild, Abläufen und Glossar; Hinweis „Erste Schritte“ lässt sich ausblenden', async ({ page }) => {
    await page.goto('/#start');
    await expect(page.locator('.erste')).toBeVisible();
    await page.getByRole('button', { name: 'Hinweis ausblenden' }).click();
    await expect(page.locator('.erste')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.erste')).toHaveCount(0);
    await page.goto('/#hilfe');
    await expect(page.getByRole('img', { name: /Ablauf: Du gibst das Ziel vor/ })).toBeVisible();
    await expect(page.locator('.glossar dt', { hasText: 'Rückgabe' })).toBeVisible();
    await expect(page.locator('.glossar dt', { hasText: 'Taskmanager' })).toBeVisible();
    await ohneQuerscroll(page);
  });

  test('Pause und Fortsetzen einer Sitzung', async ({ page }) => {
    await page.goto('/#start');
    const csv = page.locator('.row[data-projekt="csv-tool"]');
    await expect(csv.locator('.row-main')).toHaveAttribute('aria-expanded', 'true');
    await csv.getByRole('button', { name: 'Pause' }).click();
    await expect(csv.locator('.state')).toHaveText('pausiert', { timeout: 8000 });
    await expect(csv.getByRole('button', { name: 'Fortsetzen' })).toBeVisible();
    await csv.getByRole('button', { name: 'Fortsetzen' }).click();
    await expect(csv.locator('.state')).toHaveText('läuft', { timeout: 8000 });
  });

  test('Navigation auf dem iPad sichtbar und bedienbar @ipad', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto('/#start');
    await expect(page.locator('.nav')).toBeHidden();
    await page.locator('.nav-schmal').getByRole('link', { name: 'Kontingente' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Kontingente' })).toBeVisible();
    await expect(page.locator('.nav-schmal a[aria-current="page"]')).toHaveText('Kontingente');
    await ohneQuerscroll(page);
  });

  test('Tastatur: Sprunglink führt zum Inhalt', async ({ page }) => {
    await page.goto('/#start');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeFocused();
  });
});

test('Schutz der neuen Schnittstellen', async ({ request }) => {
  expect((await request.get('/api/brett?projekt=../etc')).status()).toBe(404);
  expect((await request.get('/api/brett?projekt=jub-trainer')).status()).toBe(404);
  expect((await request.get('/api/rueckgabe?projekt=csv-tool&id=../tasks')).status()).toBe(404);
  expect((await request.get('/api/brett?projekt=csv-tool', { headers: { Origin: 'https://boese.example' } })).status()).toBe(403);
  expect((await request.post('/api/pause', { data: { projekt: 'csv-tool', pausiert: true } })).status()).toBe(403);
  expect((await request.post('/api/pause', { headers: { 'X-Fat-Man': '1' }, data: { projekt: 'csv-tool' } })).status()).toBe(400);
  expect((await request.post('/api/pause', { headers: { 'X-Fat-Man': '1' }, data: { projekt: 'gibt-es-nicht', pausiert: true } })).status()).toBe(400);
  const v = await (await request.get('/api/verlauf?tage=1')).json();
  expect(v.map((x: { konto: string }) => x.konto)).toEqual(['konto2', 'codex']);
});

test.describe('Ausbau 2: Suche, Pause seit, Server-Stand', () => {
  test('Suche filtert das Auftragsbrett, Escape leert sie', async ({ page }) => {
    await page.goto('/#brett/csv-tool');
    await expect(page.locator('.zettel').first()).toBeVisible();
    const alle = await page.locator('.zettel').count();
    await page.getByLabel('Aufträge durchsuchen').fill('JSON');
    await expect(page.locator('.zettel')).toHaveCount(1);
    await expect(page.locator('.treffer')).toHaveText(`1 von ${alle} Aufträgen passen zu „JSON“.`);
    await page.getByLabel('Aufträge durchsuchen').press('Escape');
    await expect(page.locator('.zettel')).toHaveCount(alle);
  });

  test('Suche filtert das Protokoll, Projektwahl wie im Brett', async ({ page }) => {
    await page.goto('/#protokolle');
    await expect(page.locator('.ereignis').first()).toBeVisible();
    await expect(page.getByRole('group', { name: 'Projekt' }).getByRole('link', { name: 'Alle Projekte' })).toHaveAttribute('aria-current', 'page');
    await page.getByLabel('Protokoll durchsuchen').fill('T-005');
    await expect(page.locator('.ereignis').first()).toContainText('T-005');
    for (const t of await page.locator('.ereignis').allTextContents()) expect(t).toContain('T-005');
    await page.getByLabel('Protokoll durchsuchen').fill('gibt es nicht');
    await expect(page.getByText('Keine Einträge zu „gibt es nicht“.')).toBeVisible();
  });

  test('Pause zeigt, seit wann', async ({ page }) => {
    await page.goto('/');
    const csv = page.locator('.row', { hasText: 'csv-tool' }).first();
    await csv.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByText(/Pausiert seit \d\d:\d\d Uhr: neue Aufträge warten/)).toBeVisible();
    await csv.getByRole('button', { name: 'Fortsetzen' }).click();
  });

  test('Älterer Server: klarer Hinweis zum Neustart', async ({ page }) => {
    await page.route('**/api/kurz', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await page.goto('/');
    await expect(page.getByRole('alert').filter({ hasText: 'älteren Fassung' })).toBeVisible();
  });

  test('Aktueller Server: kein Hinweis', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'älteren Fassung' })).toHaveCount(0);
  });
});
