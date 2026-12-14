/* Public local screenshots. Intercept cart initialization to avoid DB writes. */
const { chromium } = require(process.env.TEMP + '/glow-browser-review/node_modules/playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const output = path.resolve(__dirname, '../docs/evidencias/capturas');

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text());
    });
    await page.route('**/api/carrito', route => route.fulfill({ json: { items: [], total: 0, cantidad_total: 0 } }));
    for (const width of [360, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto('http://localhost:5174/#/catalogo');
      await page.getByRole('heading', { name: 'Catálogo de Productos', exact: true }).waitFor();
      await page.locator('.customer-product-card').nth(2).waitFor();
      for (const image of await page.locator('.customer-product-card img, .customer-hero-image').all()) {
        await image.scrollIntoViewIfNeeded(); await image.evaluate(img => img.decode());
      }
      assert.equal(await page.locator('.customer-product-card').count(), 3, 'La revisión debe conservar los tres productos originales.');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Desbordamiento ${width}`);
      await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
      await page.screenshot({ path: path.join(output, `catalogo-local-${width}.png`), fullPage: true, animations: 'disabled' });
    }
    assert.deepEqual(errors, []);
    console.log('APROBADO: catálogo local, banner y tres productos a cuatro anchos. Carrito interceptado; sin escrituras.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
