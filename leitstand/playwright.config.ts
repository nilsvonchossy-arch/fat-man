import { defineConfig, devices } from '@playwright/test';

// Läuft in Ubuntu mit dem vorhandenen Chromium (~/.cache/ms-playwright, Build 1255 = Playwright 1.65.1).
// Server mit Beispieldaten und Teamstart als Trockenlauf; csv-tool bekommt Schein-Ordner, damit der echte
// Startskript-Trockenlauf (team-start-wsl.ps1 -NurAnzeigen) durchläuft.
const PORT = 4749;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'ipad', use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 } }, grep: /@ipad/ },
  ],
  webServer: {
    command: `rm -rf /tmp/fm-e2e && mkdir -p /tmp/fm-e2e/projekte/csv-tool /tmp/fm-e2e/projekte/csv-tool-control && FM_DEMO=1 FM_TROCKEN=1 FM_PORT=${PORT} FM_PROJEKTE=/tmp/fm-e2e/projekte FM_ZUSTAND=/tmp/fm-e2e/zustand node server/main.ts`,
    url: `http://127.0.0.1:${PORT}/api/lage`,
    reuseExistingServer: false,
    timeout: 30000,
  },
});
