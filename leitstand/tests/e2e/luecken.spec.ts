// Lücken aus dem Hackathon (29.11.2026) im Vorführmodus: Rolle „nicht erreichbar“ an der Rolle und unter
// „Wartet auf dich“, geltende Kontingentgrenze je Projekt (Projektregel oder Grundregel 16) statt fest 90 %.
import { expect, test } from '@playwright/test';

const ohneQuerscroll = async (page: import('@playwright/test').Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test.describe('Rolle nicht erreichbar', () => {
  test('Codex im „Agent command center“: Zustand und Hinweis an der Rolle, Eintrag unter „Wartet auf dich“ @ipad', async ({ page }) => {
    await page.goto('/?theme=light#start');
    const probe = page.locator('.row[data-projekt="fm-probe"]');
    await expect(probe.getByText('wartet auf dich')).toBeVisible();
    // Schild auf der Tafel: nicht „wartet“, sondern „nicht erreichbar“
    const schild = probe.locator('.row-main .mag').filter({ hasText: 'worker-2' });
    await expect(schild).toHaveAttribute('data-s', 'unerreichbar');
    await expect(schild).toHaveAttribute('title', 'worker-2 – nicht erreichbar');
    await probe.locator('.row-main').click();
    const zeile = probe.locator('.lage li[data-rolle="worker-2"]');
    await expect(zeile).toHaveAttribute('data-s', 'unerreichbar');
    await expect(zeile.locator('.was')).toContainText('ist nicht erreichbar: Codex zeigt die Ansicht „Agent command center“ statt des Eingabefelds');
    await expect(zeile.locator('.was-hinweis')).toContainText('verlassen (meist mit Esc)');
    await expect(zeile.locator('.was-hinweis')).toContainText('Danach den Auftrag erneut senden.');
    // „Wartet auf dich“: eigener Eintrag mit Hinweis, keine „fragt“-Formulierung
    const eintrag = page.locator('#fragen .ask').filter({ hasText: 'worker-2 ist nicht erreichbar' });
    await expect(eintrag).toHaveCount(1);
    await expect(eintrag).toContainText('Esc');
    await expect(eintrag.locator('.ask-top')).not.toContainText('fragt');
    await ohneQuerscroll(page);
  });

  test('Lagebild-Schnittstelle liefert den Zustand und den Hinweis', async ({ request }) => {
    const l = await (await request.get('/api/lage')).json();
    const w2 = l.sitzungen.find((s: { projekt: string }) => s.projekt === 'fm-probe').team.find((m: { name: string }) => m.name === 'worker-2');
    expect(w2).toMatchObject({ zustand: 'unerreichbar', konto: 'codex' });
    expect(w2.hinweis).toContain('Agent command center');
  });
});

test.describe('Geltende Kontingentgrenze', () => {
  test('je Sitzung: Projektregel P-001 oder Grundregel 16', async ({ page }) => {
    await page.goto('/#start');
    const csv = page.locator('.row[data-projekt="csv-tool"]');
    await expect(csv.locator('.grenze-projekt')).toHaveAttribute('data-quelle', 'projektregel');
    await expect(csv.locator('.grenze-projekt')).toContainText('Keine neuen Aufträge ab 80 % im 5-h-Fenster');
    await expect(csv.locator('.grenze-projekt')).toContainText('(Projektregel P-001)');
    const probe = page.locator('.row[data-projekt="fm-probe"]');
    await probe.locator('.row-main').click();
    await expect(probe.locator('.grenze-projekt')).toHaveAttribute('data-quelle', 'standard');
    await expect(probe.locator('.grenze-projekt')).toContainText('Keine neuen Aufträge ab 70 % im 5-h-Fenster, Stufe 2 ab 85 % im 5-h-Fenster oder 80 % der Woche (Grundregel 16).');
    // Ring der Konten folgt der Grenze (Konto 2 arbeitet in beiden Projekten: strengste gilt)
    await expect(page.locator('.side [data-konto="konto2"]')).toHaveAttribute('data-grenze', '70');
  });

  test('Kontingente: Linie, Legende und Fußnote nennen die geltende Grenze, nicht fest 90 %', async ({ page }) => {
    await page.goto('/#kontingente');
    const k2 = page.locator('.konto-karte[data-konto="konto2"]');
    await expect(k2.locator('.grenze-text')).toHaveText('Grenze 70 %');
    await expect(k2.locator('.leg-grenze-text')).toHaveText('keine neuen Aufträge ab 70 % (Grundregel 16 für fm-probe; csv-tool: 80 % (Projektregel P-001))');
    // Linie liegt bei 70 % (nicht bei 90 %): y-Lage gegen die 50-%- und 100-%-Rasterlinien prüfen
    const lage = await k2.locator('svg.kurve').evaluate((svg) => {
      const y = (sel: string) => Number(svg.querySelector(sel)!.getAttribute('y1'));
      const raster = [...svg.querySelectorAll('line.raster')].map((l) => Number(l.getAttribute('y1')));
      return { grenze: y('line.grenze'), y0: raster[0], y100: raster[2] };
    });
    expect((lage.y0 - lage.grenze) / (lage.y0 - lage.y100)).toBeCloseTo(0.7, 2);
    const fuss = page.locator('.grenzen-fussnote');
    await expect(fuss).toContainText('sonst Grundregel 16: keine neuen Aufträge ab 70 % im 5-h-Fenster');
    await expect(fuss).toContainText('Laufend: csv-tool 80 % (Projektregel P-001), fm-probe 70 % (Grundregel 16).');
    await expect(page.getByText('Grenze 90 %')).toHaveCount(0);
    await expect(page.getByText('ab 90 %')).toHaveCount(0);
  });

  test('Hilfe nennt Grundregel 16 statt 90 %', async ({ page }) => {
    await page.goto('/#hilfe');
    await expect(page.getByText('ohne eigene Projektregel 70 % im 5-h-Fenster (Grundregel 16)')).toBeVisible();
  });
});
