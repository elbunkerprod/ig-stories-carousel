// @ts-check
import { defineConfig, devices } from '@playwright/test';

/**
 * Config de Playwright para pruebas mobile de El Búnker Tools.
 * Repo plain-JS ESM: por eso el archivo es .mjs, no .ts.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:8771',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node server-unified.mjs',
    env: { ...process.env, PORT: '8771' },
    url: 'http://127.0.0.1:8771',
    reuseExistingServer: true,
    timeout: 30_000,
  },
  projects: [
    {
      name: 'iphone-12',
      //devices['iPhone 12'] usa webkit por defecto; instalamos solo chromium,
      //así que forzamos chromium manteniendo viewport/UA del dispositivo.
      use: { ...devices['iPhone 12'], defaultBrowserType: 'chromium' },
    },
    {
      name: 'pixel-5',
      use: { ...devices['Pixel 5'] },
    },
  ],
});