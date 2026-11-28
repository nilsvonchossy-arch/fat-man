// Bildschirmfotos des Tray-Fensters (AP9/AP10) mit nachgebautem Claude-Desktop. Aufruf in Ubuntu: node tests/fotos-tray.mjs fotos/tray
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const ziel = process.argv[2] || 'fotos/tray';
fs.mkdirSync(ziel, { recursive: true });
const seite = new URL('../../tray/index.html', import.meta.url).href;
const antwort = { code: 0, stdout: JSON.stringify({ zeit: 'z', farbe: 'gelb', titel: 'Eine Sitzung wartet auf dich.', text: 'In fm-probe braucht eine Rolle deine Antwort. csv-tool läuft normal weiter.',
  wartet: ['fm-probe'], steht: [], sitzungen: [{ projekt: 'fm-probe', zustand: 'wartet' }, { projekt: 'csv-tool', zustand: 'laeuft' }],
  konten: [{ id: 'konto2', kurz: 'K2', fuenf: 78, woche: 61 }, { id: 'codex', kurz: 'Codex', fuenf: 12, woche: 28 }, { id: 'agy', kurz: 'Gemini', fuenf: null, woche: null }] }) };
const browser = await chromium.launch();
for (const thema of ['light', 'dark']) {
  const p = await browser.newPage({ viewport: { width: 380, height: 640 }, colorScheme: thema });
  await p.addInitScript((a) => {
    const desktop = {
      install: { state: async () => 'installed' }, permissions: { state: async () => ({}), manage: async () => {} }, window: { show: async () => {} },
      childProcess: { exec: async () => ({ ...a, stderr: '', signal: null, truncated: false }), spawn: () => ({ on() {}, kill: async () => {} }) },
      notification: { show: async () => {} }, tray: { set: async () => true }, globalShortcut: { register: async () => true, unregister: async () => {} }, fs: { stat: async () => ({}) },
    };
    window.claude = { use: async (n) => (n === 'desktop' ? desktop : null) };
  }, antwort);
  await p.goto(seite);
  await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(ziel, `fenster-${thema}.png`), fullPage: true });
  await p.locator('#zuEinst').click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(ziel, `einstellungen-${thema}.png`), fullPage: true });
  await p.close();
}
await browser.close();
console.log('ok');
