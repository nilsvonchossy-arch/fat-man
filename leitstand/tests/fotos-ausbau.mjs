// Bildschirmfotos der Leitstand-Bereiche (Ausbau AP10) mit dem Demo-Server.
// Aufruf in Ubuntu (Server läuft mit FM_DEMO=1 FM_PORT=4748):  node tests/fotos-ausbau.mjs http://127.0.0.1:4748 fotos/ausbau
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const basis = process.argv[2] || 'http://127.0.0.1:4748';
const ziel = process.argv[3] || 'fotos/ausbau';
fs.mkdirSync(ziel, { recursive: true });
const SEITEN = [['start', '#start'], ['brett', '#brett/csv-tool/T-005'], ['kontingente', '#kontingente'], ['protokolle', '#protokolle'], ['hilfe', '#hilfe']];
const GERAETE = [['laptop', 1440, 1000], ['ipad', 820, 1180]];
const browser = await chromium.launch();
for (const [geraet, b, h] of GERAETE) {
  for (const thema of ['light', 'dark']) {
    const seite = await browser.newPage({ viewport: { width: b, height: h } });
    await seite.addInitScript(() => { try { localStorage.setItem('fm-hilfe-gesehen', '1'); } catch {} });
    for (const [name, hash] of SEITEN) {
      await seite.goto(`${basis}/?foto&theme=${thema}${hash}`);
      await seite.waitForTimeout(900);
      const datei = path.join(ziel, `${geraet}-${name}-${thema}.png`);
      await seite.screenshot({ path: datei, fullPage: true });
      console.log(datei);
    }
    await seite.close();
  }
}
await browser.close();
