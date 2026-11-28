// Tray-Starter (AP9 T3) im Browser mit nachgebautem Claude-Desktop: Anzeige, Hinweise nur bei Wechsel,
// Start/Stopp und vor allem: es laufen nur die zwei festen Befehle (F8).
import { expect, test, type Page } from '@playwright/test';

const SEITE = new URL('../../../tray/index.html', import.meta.url).href;
const KURZ_BEFEHL = 'curl.exe -s --max-time 3 http://127.0.0.1:4747/api/kurz';
const kurz = (farbe: string, titel: string, sitz: [string, string][]) => ({
  code: 0, stdout: JSON.stringify({ zeit: 'z', farbe, titel, text: 'Satz', wartet: sitz.filter((s) => s[1] === 'wartet').map((s) => s[0]),
    steht: sitz.filter((s) => s[1] === 'steht').map((s) => s[0]), sitzungen: sitz.map(([projekt, zustand]) => ({ projekt, zustand })) }) });
const GRUEN = kurz('gruen', 'Dein Team arbeitet.', [['csv-tool', 'laeuft']]);
const GELB = kurz('gelb', 'Eine Sitzung wartet auf dich.', [['fm-probe', 'wartet'], ['csv-tool', 'laeuft']]);
const AUS = { code: 7, stdout: '' };

async function oeffne(page: Page, antwort: { code: number; stdout: string } | null) {
  await page.clock.install();
  await page.addInitScript((a) => {
    const log = { exec: [] as string[], spawn: [] as unknown[], tray: [] as unknown[], hinweise: [] as string[], kuerzel: [] as string[], kill: 0 };
    (window as any).__fm = { log, antwort: a };
    if (a === null) { (window as any).claude = { use: async () => null }; return; }
    const desktop = {
      install: { state: async () => 'installed' },
      permissions: { state: async () => ({}), manage: async () => {} },
      window: { show: async () => {} },
      childProcess: {
        exec: async (cmd: string) => { log.exec.push(cmd); return { ...(window as any).__fm.antwort, stderr: '', signal: null, truncated: false }; },
        spawn: (cmd: string, args: string[]) => {
          log.spawn.push([cmd, args]);
          const h: Record<string, (...x: unknown[]) => void> = {};
          return { on: (ev: string, fn: (...x: unknown[]) => void) => { h[ev] = fn; }, kill: async () => { log.kill++; h.exit?.(0, null); },
            stdout: { on() {} }, stderr: { on() {} }, stdin: { write: async () => {}, end: async () => {} }, pid: Promise.resolve(42) };
        },
      },
      notification: { show: async ({ body }: { body: string }) => { log.hinweise.push(body); } },
      tray: { set: async (o: any) => { log.tray.push({ toolTip: o.toolTip, icon: String(o.icon).slice(0, 22), menue: o.menu.map((m: any) => m.label || m.type) }); return true; }, remove: async () => {} },
      globalShortcut: { register: async (k: string) => { log.kuerzel.push(k); return true; }, unregister: async () => {}, unregisterAll: async () => {} },
      fs: { stat: async () => ({}) },
    };
    (window as any).claude = { use: async (n: string) => (n === 'desktop' ? desktop : null) };
  }, antwort);
  await page.goto(SEITE);
}
const log = (page: Page) => page.evaluate(() => (window as any).__fm.log);
const setzeAntwort = (page: Page, a: unknown) => page.evaluate((x) => { (window as any).__fm.antwort = x; }, a);

test('Tray: zeigt die Kurzlage, setzt Symbol, Menü und Kürzel', async ({ page }) => {
  await oeffne(page, GELB);
  await expect(page.locator('#titel')).toHaveText('Eine Sitzung wartet auf dich.');
  await expect(page.locator('#sitzListe li').first()).toContainText('fm-probe');
  await expect(page.locator('#sitzListe li').first().locator('.pill')).toHaveText('wartet auf dich');
  await expect(page.locator('#oeffnen')).toBeVisible();
  for (const id of ['#starten', '#beenden', '#rechte', '#neu']) await expect(page.locator(id), id).toBeHidden();
  await expect.poll(async () => (await log(page)).tray.length).toBeGreaterThan(0);
  const l = await log(page);
  const t = l.tray.at(-1);
  expect(t.toolTip).toBe('Eine Sitzung wartet auf dich.');
  expect(t.icon).toBe('data:image/png;base64,');
  expect(t.menue).toContain('Leitstand öffnen');
  expect(t.menue).not.toContain('Leitstand beenden');
  expect(l.kuerzel).toEqual(['Alt+Shift+F']);
  expect(l.hinweise).toEqual([]);
});

test('Tray: Hinweis nur beim Wechsel zu „wartet“, nicht beim zweiten Abruf', async ({ page }) => {
  await oeffne(page, GRUEN);
  await expect(page.locator('#titel')).toHaveText('Dein Team arbeitet.');
  await setzeAntwort(page, GELB);
  await page.clock.runFor(10_500);
  await expect(page.locator('#titel')).toHaveText('Eine Sitzung wartet auf dich.');
  await expect.poll(async () => (await log(page)).hinweise).toEqual(['fm-probe wartet auf dich. Öffne den Leitstand, um zu antworten.']);
  await page.clock.runFor(10_500);
  expect((await log(page)).hinweise.length).toBe(1);
});

test('Tray: Leitstand aus, starten und beenden ohne Fehlalarm', async ({ page }) => {
  await oeffne(page, AUS);
  await expect(page.locator('#titel')).toHaveText('Der Leitstand läuft nicht.');
  await page.locator('#starten').click();
  await expect.poll(async () => (await log(page)).spawn.length).toBe(1);
  const [cmd, args] = (await log(page)).spawn[0];
  expect(cmd).toBe('wsl.exe');
  expect(args.slice(0, 5)).toEqual(['-d', 'Ubuntu', '--cd', 'C:\\dev\\fat-man\\leitstand', '--']);
  await setzeAntwort(page, GRUEN);
  await page.clock.runFor(2_500);
  await expect(page.locator('#titel')).toHaveText('Dein Team arbeitet.');
  await expect(page.locator('#beenden')).toBeVisible();
  await page.locator('#beenden').click();
  await setzeAntwort(page, AUS);
  await page.clock.runFor(2_000);
  await expect(page.locator('#titel')).toHaveText('Der Leitstand läuft nicht.');
  const l = await log(page);
  expect(l.kill).toBe(1);
  expect(l.hinweise).toEqual([]);
});

test('Tray: meldet einen echten Ausfall', async ({ page }) => {
  await oeffne(page, GRUEN);
  await expect(page.locator('#titel')).toHaveText('Dein Team arbeitet.');
  await setzeAntwort(page, AUS);
  await page.clock.runFor(10_500);
  await expect.poll(async () => (await log(page)).hinweise.length).toBe(1);
  expect((await log(page)).hinweise[0]).toContain('nicht mehr erreichbar');
});

test('Tray: alte Leitstand-Fassung wird erkannt', async ({ page }) => {
  await oeffne(page, { code: 0, stdout: '{"fehler":"Unbekannt"}' });
  await expect(page.locator('#titel')).toHaveText('Der Leitstand läuft in einer alten Fassung.');
  await expect(page.locator('#satz')).toContainText('Fat Man Leitstand');
});

test('Tray: führt nur die zwei festen Befehle aus', async ({ page }) => {
  await oeffne(page, AUS);
  await page.locator('#starten').click();
  await setzeAntwort(page, GELB);
  await page.clock.runFor(31_000);
  const l = await log(page);
  expect(l.exec.length).toBeGreaterThan(3);
  expect(new Set(l.exec)).toEqual(new Set([KURZ_BEFEHL]));
  expect(l.spawn.map((s: any) => s[0])).toEqual(['wsl.exe']);
});

test('Tray: ohne Claude-Desktop nur ein Hinweis, kein Absturz', async ({ page }) => {
  await oeffne(page, null);
  await expect(page.locator('#titel')).toHaveText('Fat Man Tray läuft nur als App.');
});

test('Tray: Einstellungen, ungültiger Ordner wird abgelehnt', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 480 });
  await oeffne(page, GRUEN);
  await page.locator('#zuEinst').click();
  await expect(page.locator('#ordnerStatus')).toHaveText('gefunden');
  await page.locator('#ordner').fill('C:\\dev\\"; calc');
  await page.locator('#ordner').press('Enter');
  await page.locator('#ordner').blur();
  await expect(page.locator('#ordnerStatus')).toHaveText('ungültig');
  await page.locator('#fertig').click();
  await expect(page.locator('#ordnerZeile')).toHaveText('Ordner C:\\dev\\fat-man');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Tray 1.1: Kontingente als Balken und Meldung unter „Letzte Meldungen“', async ({ page }) => {
  const mitKonten = (a: { code: number; stdout: string }, fuenf: number) => ({ code: 0, stdout: JSON.stringify({ ...JSON.parse(a.stdout), konten: [{ id: 'konto2', kurz: 'K2', fuenf, woche: 61 }] }) });
  await oeffne(page, mitKonten(GRUEN, 80));
  await expect(page.locator('#kontListe li')).toHaveCount(1);
  await expect(page.locator('#kontListe li')).toContainText('80 % im 5-h-Fenster, Woche 61 %');
  await expect(page.locator('#meldBlock')).toBeHidden();
  await setzeAntwort(page, mitKonten(GELB, 92));
  await page.clock.runFor(10_500);
  await expect.poll(async () => (await log(page)).hinweise.length).toBe(2);
  await expect(page.locator('#meldListe li')).toHaveCount(2);
  await expect(page.locator('#meldListe')).toContainText('K2 hat 92 % im 5-h-Fenster erreicht');
  await expect(page.locator('#kontListe .balken')).toHaveAttribute('data-stufe', 'voll');
});

test('Tray 1.1: Ruhezeit lässt das Symbol weiterlaufen, Hinweise schweigen', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('fm-tray', JSON.stringify({ ruheAn: true, ruheVon: '00:00', ruheBis: '23:59' })); });
  await oeffne(page, GRUEN);
  await setzeAntwort(page, GELB);
  await page.clock.runFor(10_500);
  await expect(page.locator('#titel')).toHaveText('Eine Sitzung wartet auf dich.');
  expect((await log(page)).hinweise).toEqual([]);
  await page.locator('#zuEinst').click();
  await expect(page.locator('#ruhe')).toBeChecked();
  await expect(page.locator('#ruheVon')).toHaveValue('00:00');
});
