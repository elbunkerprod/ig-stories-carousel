// @ts-check
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve('tests', 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const ROUTES = ['/', '/video', '/historia', '/feed', '/calendario'];

function routeSlug(route) {
  const slug = route === '/' ? 'home' : route.replace(/^\//, '').replace(/[^a-z0-9-]+/gi, '-');
  return slug || 'home';
}

/**
 * Carga una ruta, espera a que el render (custom elements) se asiente
 * y devuelve el resultado del chequeo de overflow horizontal.
 */
async function loadAndCheck(page, route) {
  await page.goto(route, { waitUntil: 'load', timeout: 30_000 });
  try {
    await page.waitForLoadState('networkidle', { timeout: 10_000 });
  } catch {
    // networkidle puede no llegar nunca (SSE, polling, websockets): seguimos igual
  }
  await page.waitForTimeout(1500); // dar tiempo a los custom elements a renderizar

  return page.evaluate(() => {
    const vw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    const overflow = sw > vw + 1;

    let offenders = [];
    if (overflow) {
      const all = document.querySelectorAll('*');
      for (const el of all) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.right > vw + 2 || r.left < -2) {
          const classes = typeof el.className === 'string'
            ? el.className.trim().split(/\s+/).slice(0, 3).join('.')
            : '';
          offenders.push(
            `${el.tagName.toLowerCase()}${classes ? '.' + classes : ''} right=${Math.round(r.right)} left=${Math.round(r.left)}`
          );
          if (offenders.length >= 10) break;
        }
      }
    }

    return {
      viewportWidth: vw,
      scrollWidth: sw,
      overflow,
      offenders,
    };
  });
}

function formatOverflowReport(route, device, res) {
  const list = res.offenders.length
    ? '\nElementos ofensivos (hasta 10):\n  - ' + res.offenders.join('\n  - ')
    : '\n(no se identificaron elementos individuales concretos)';
  return `[${device}] ${route}: scrollWidth=${res.scrollWidth} > innerWidth=${res.viewportWidth}${list}`;
}

for (const route of ROUTES) {
  test(`overflow horizontal: ${route}`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);

    const res = await loadAndCheck(page, route);

    // Screenshot siempre (pasar/colar) para referencia visual
    const shotPath = path.join(SCREENSHOT_DIR, `${routeSlug(route)}-${testInfo.project.name}.png`);
    await page.screenshot({ fullPage: true, path: shotPath });

    expect(
      res.overflow,
      formatOverflowReport(route, testInfo.project.name, res)
    ).toBe(false);
  });
}

test('calendario: overlay del evento no desborda el viewport', async ({ page }, testInfo) => {
  test.setTimeout(60_000);

  await page.goto('/calendario', { waitUntil: 'load', timeout: 30_000 });
  try {
    await page.waitForLoadState('networkidle', { timeout: 10_000 });
  } catch {
    // idem: se ignora si networkidle no llega
  }
  await page.waitForTimeout(1500);

  // Click de la primera celda con evento dentro del shadow root de ig-calendar
  const clicked = await page.evaluate(() => {
    const cal = document.querySelector('ig-calendar');
    if (!cal || !cal.shadowRoot) return { ok: false, reason: 'ig-calendar o su shadowRoot no existen' };
    const cell = cal.shadowRoot.querySelector('.dia.tiene-evento');
    if (!cell) return { ok: false, reason: 'no hay ninguna celda .dia.tiene-evento' };
    cell.click();
    return { ok: true };
  });
  expect(clicked.ok, clicked.reason || 'celda con evento clickeada').toBe(true);

  await page.waitForTimeout(600);

  // Screenshot del overlay abierto
  const shotPath = path.join(SCREENSHOT_DIR, `calendario-overlay-${testInfo.project.name}.png`);
  await page.screenshot({ fullPage: true, path: shotPath });

  // El panel del overlay no debe desbordar el viewport.
  // Ojo: .overlay-panel vive dentro del shadow root de ig-calendar.
  const panel = await page.evaluate(() => {
    const cal = document.querySelector('ig-calendar');
    const el = cal && cal.shadowRoot
      ? cal.shadowRoot.querySelector('.overlay-panel')
      : document.querySelector('.overlay-panel');
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    return {
      found: true,
      right: Math.round(r.right),
      left: Math.round(r.left),
      innerWidth: window.innerWidth,
    };
  });

  expect(panel.found, '.overlay-panel no se encontró en el DOM').toBe(true);
  expect(
    panel.right,
    `[${testInfo.project.name}] .overlay-panel right=${panel.right} > innerWidth+1=${panel.innerWidth + 1}`
  ).toBeLessThanOrEqual(panel.innerWidth + 1);
});