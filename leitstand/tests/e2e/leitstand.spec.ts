import { expect, test } from '@playwright/test';

test.describe('U1 Teamübersicht', () => {
  test('Ampel, Sitzungen, Lagebild und Kontingente @ipad', async ({ page }) => {
    await page.goto('/?theme=light#start');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eine Sitzung wartet auf dich.');
    await expect(page.locator('.ampel .y.on')).toBeVisible();
    const zeilen = page.locator('.rows > .row');
    await expect(zeilen).toHaveCount(2);
    // erste Sitzung ist aufgeklappt: „Was passiert gerade?“ mit einer Zeile je Rolle
    const csv = page.locator('.row[data-projekt="csv-tool"]');
    await expect(csv.getByText('Was passiert gerade?')).toBeVisible();
    await expect(csv.locator('.lage li')).toHaveCount(6);
    await expect(csv.getByText('Codex, GPT-6.2-Sol').first()).toBeVisible();
    // fm-probe wartet, Prüfer-Schild trägt deutschen Namen
    const probe = page.locator('.row[data-projekt="fm-probe"]');
    await expect(probe.getByText('wartet auf dich')).toBeVisible();
    await expect(probe.locator('.row-main .mag').filter({ hasText: 'Prüfer' })).toHaveAttribute('data-s', 'fragt');
    await probe.locator('.row-main').click();
    await expect(probe.locator('.row-main')).toHaveAttribute('aria-expanded', 'true');
    // Wartet auf dich (Frage, nicht erreichbare Rolle, Entscheidung) + Kontingente (Konto 1 gesperrt, Gemini optional)
    await expect(page.locator('#fragen .ask')).toHaveCount(3);
    await expect(page.locator('#fragen .entscheidung')).toContainText('vitest');
    await expect(page.locator('[data-konto="konto2"]')).toContainText('34 %');
    await expect(page.locator('[data-konto="konto1"]')).toContainText('Gesperrt bis 23.11. – gehört Little Boy/JUB');
    await expect(page.locator('[data-konto="agy"]')).toContainText('Verbrauch nicht messbar');
    // keine waagerechte Scrollleiste
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('Filter und Fachbegriff zum Antippen', async ({ page }) => {
    await page.goto('/#start');
    await page.getByRole('link', { name: 'Wartet', exact: true }).click();
    await expect(page).toHaveURL(/#start\/wartet$/);
    await expect(page.locator('.rows > .row')).toHaveCount(1);
    await page.getByRole('button', { name: 'Kontingente' }).click();
    await expect(page.getByRole('tooltip').filter({ hasText: '5-Stunden-Fenster' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.pop')).toHaveCount(0);
  });

  test('Thema umschalten und merken', async ({ page }) => {
    await page.goto('/?theme=light#start');
    await page.getByRole('button', { name: 'Dunkles Thema' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto('/#start');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('Assistent „Neue Sitzung“', () => {
  test('Klein, neues Projekt, Anbieter wechseln, Trockenlauf-Start', async ({ page }) => {
    await page.goto('/#start');
    await page.getByRole('link', { name: 'Neue Sitzung' }).click();
    await expect(page.getByRole('heading', { name: 'Woran soll das Team arbeiten?' })).toBeVisible();
    // ungültiger Name sperrt „Weiter“
    await page.getByRole('textbox', { name: 'Name des neuen Projekts' }).fill('mein projekt');
    await expect(page.getByRole('alert')).toContainText('Kleinbuchstaben');
    await expect(page.getByRole('button', { name: 'Weiter' })).toBeDisabled();
    await page.getByRole('textbox', { name: 'Name des neuen Projekts' }).fill('haushaltsbuch');
    await page.getByRole('button', { name: 'Python' }).click();
    await page.getByRole('link', { name: 'Weiter' }).click();

    await page.getByRole('radio', { name: /Klein/ }).click();
    await expect(page.locator('.tafel .mag')).toHaveCount(3);
    await page.getByRole('link', { name: 'Weiter' }).click();

    await page.getByRole('button', { name: 'Einen Worker mehr' }).click();
    await page.getByRole('switch', { name: 'Tester dabei' }).click();
    await expect(page.locator('.tafel .mag')).toHaveCount(5);
    await page.getByLabel('Name der eigenen Vorlage').fill('Mein Duo');
    await page.getByRole('button', { name: 'Als Vorlage speichern' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Gespeichert als „Mein Duo“' })).toBeVisible();
    await page.getByRole('link', { name: 'Weiter' }).click();

    // Konto 1 gesperrt, Gemini (angemeldet) wählbar
    const anbieterPruefer = page.getByLabel('Anbieter für Prüfer');
    await expect(anbieterPruefer.locator('option[value="konto1"]')).toBeDisabled();
    await expect(anbieterPruefer.locator('option[value="agy"]')).toBeEnabled();
    // alle Worker auf Claude → Hinweis „selber Anbieter“
    await page.getByLabel('Anbieter für worker-1').selectOption('konto2');
    await expect(page.locator('.hint')).toContainText('selben Anbieter');
    await page.getByLabel('Anbieter für worker-1').selectOption('codex');
    await page.getByLabel('Modell für worker-1').selectOption('gpt-6-luna');
    await expect(page.locator('.tafel')).toContainText('GPT-6-Luna');
    // Prüfer auf Gemini: Modelle aus der Gemini-CLI, Verbrauch vorsichtig geschätzt
    await anbieterPruefer.selectOption('agy');
    await page.getByLabel('Modell für Prüfer').selectOption('gemini-3.8-flash-high');
    await expect(page.locator('.tafel')).toContainText('Gemini 3.8 Flash (High)');
    await expect(page.locator('.est-row[data-konto="agy"]')).toContainText('vorsichtig');
    await page.getByRole('link', { name: 'Weiter' }).click();

    // Voreinstellung nach Nils: 5-h-Fenster bis 100 %, Woche bis 97 %
    await expect(page.locator('.limit-top output').first()).toHaveText('100 %');
    await expect(page.locator('.limit-top output').nth(1)).toHaveText('97 % der Woche');
    await page.getByLabel('Grenze 5-Stunden-Fenster').fill('80');
    await expect(page.locator('.limit-top output').first()).toHaveText('80 %');
    await page.getByRole('switch', { name: 'Zusätzlich per Telegram melden' }).click();
    await page.getByRole('link', { name: 'Weiter' }).click();

    await expect(page.getByRole('heading', { name: 'Alles bereit?' })).toBeVisible();
    await expect(page.locator('.sum')).toContainText('haushaltsbuch (neu, Python)');
    await expect(page.locator('.sum')).toContainText('Keine neuen Aufträge ab 80 %');
    await expect(page.locator('.sum')).toContainText('Leitstand');
    await page.getByRole('button', { name: 'Team starten' }).click();
    const erg = page.getByTestId('ergebnis');
    await expect(erg).toContainText('Trockenlauf: Es wurde nichts gestartet.');
    await expect(erg).toContainText('Projektregel P-000 würde gesetzt: 80 % im 5-h-Fenster, 97 % der Woche');
    await expect(erg).toContainText('Projekt haushaltsbuch (python) anlegen');
    await expect(erg).toContainText('-OhneOrchestrator');
    await expect(erg).toContainText('-OhneFunk');
    await expect(erg).toContainText('worker-1:gpt-6-luna');
    await expect(erg).toContainText('pruefer:agy');
    await expect(erg).toContainText('pruefer:gemini-3.8-flash-high');
  });

  test('Standard für vorhandenes Projekt: echtes Startskript im Trockenlauf', async ({ page }) => {
    await page.goto('/#neu/1');
    await page.getByRole('radio', { name: /csv-tool/ }).click();
    await page.goto('/#neu/6');
    await page.getByRole('button', { name: 'Team starten' }).click();
    const erg = page.getByTestId('ergebnis');
    await expect(erg).toContainText('Trockenlauf', { timeout: 60000 });
    await erg.getByText('Ausgabe anzeigen').click();
    await expect(erg.locator('pre')).toContainText('Nur angezeigt, nichts gestartet');
    await expect(erg.locator('pre')).toContainText('worker-1');
  });

  test('Assistent in iPad-Breite ohne waagerechtes Scrollen @ipad', async ({ page }) => {
    for (const s of [1, 2, 3, 4, 5, 6]) {
      await page.goto(`/#neu/${s}`);
      await expect(page.locator('.stage h2')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Schritt ${s}`).toBe(true);
    }
  });
});

test('Schutz: Schreiben nur mit eigenem Kopf, fremder Host abgelehnt', async ({ request }) => {
  const ohne = await request.post('/api/vorlagen', { data: { name: 'x', rollen: {} } });
  expect(ohne.status()).toBe(403);
  const fremd = await request.get('/api/lage', { headers: { Host: 'boese.example:4749' } });
  expect(fremd.status()).toBe(403);
});

test('Kurzlage für den Tray-Starter: lesbar ohne Herkunft, fremde Herkunft und fremder Host abgelehnt', async ({ request }) => {
  const r = await request.get('/api/kurz');
  expect(r.status()).toBe(200);
  const k = await r.json();
  expect(k).toMatchObject({ farbe: 'gelb', titel: 'Eine Sitzung wartet auf dich.', wartet: ['fm-probe'], steht: [] });
  expect(k.sitzungen).toEqual([{ projekt: 'csv-tool', zustand: 'laeuft' }, { projekt: 'fm-probe', zustand: 'wartet' }]);
  expect(Object.keys(k).sort()).toEqual(['farbe', 'konten', 'sitzungen', 'steht', 'text', 'titel', 'wartet', 'zeit']);
  expect(k.konten.map((x: { id: string }) => x.id)).toEqual(['konto2', 'codex', 'agy']);
  const herkunft = await request.get('/api/kurz', { headers: { Origin: 'https://claude.ai' } });
  expect(herkunft.status()).toBe(403);
  const host = await request.get('/api/kurz', { headers: { Host: 'boese.example:4749' } });
  expect(host.status()).toBe(403);
  const schreiben = await request.post('/api/kurz', { headers: { 'X-Fat-Man': '1' }, data: {} });
  expect(schreiben.status()).toBe(404);
});
