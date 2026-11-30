// Weckruf für stillstehende Teams im Vorführmodus: fm-probe steht trotz offener Aufträge, die Brücke plant den nächsten Weckruf.
import { expect, test } from '@playwright/test';

test('Stillstand an der Sitzung: steht seit, Grund, nächster Weckruf @ipad', async ({ page }) => {
  await page.goto('/?theme=light#start');
  const probe = page.locator('.row[data-projekt="fm-probe"]');
  await expect(probe.locator('.still-kurz')).toHaveText(/^steht seit \d\d:\d\d Uhr, nächster Weckruf \d\d:\d\d Uhr$/);
  await probe.locator('.row-main').click();
  const lang = probe.locator('.stillstand');
  await expect(lang).toHaveAttribute('data-erinnert', 'nein');
  await expect(lang).toContainText(/Team steht seit \d\d:\d\d Uhr still \(1[3-5] min\), 2 Aufträge offen\./);
  await expect(lang).toContainText('Grund: worker-2 ist nicht erreichbar; pruefer zeigt einen Dialog.');
  await expect(lang).toContainText(/Nächster Weckruf um \d\d:\d\d Uhr\. Bisher 1 Weckruf an den Taskmanager\./);
  // csv-tool arbeitet: kein Stillstand
  await expect(page.locator('.row[data-projekt="csv-tool"] .still-kurz')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Lagebild-Schnittstelle liefert den Stillstand', async ({ request }) => {
  const l = await (await request.get('/api/lage')).json();
  const fm = l.sitzungen.find((s: { projekt: string }) => s.projekt === 'fm-probe');
  expect(fm.stillstand).toMatchObject({ weckrufe: 1, erinnert: null, offen: 2 });
  expect(new Date(fm.stillstand.naechster).getTime()).toBeGreaterThan(Date.now());
});
