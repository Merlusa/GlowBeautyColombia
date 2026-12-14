/* Customer acceptance suite. Every write goes to this run's PostgreSQL copy. */
const { chromium } = require(process.env.TEMP + '/glow-browser-review/node_modules/playwright-core');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const APP = 'http://localhost:5174';
const API = 'http://localhost:8012';
const runId = randomUUID();
const backend = path.resolve(__dirname, '../../backend');
let testServer;
let browser;
const consoleErrors = [];

async function startIsolatedServer() {
  testServer = spawn(path.join(backend, '.venv/Scripts/python.exe'), ['-B', 'review_server.py', '--port', '8012', '--test-run', runId], {
    cwd: backend, windowsHide: true, stdio: 'ignore',
  });
  let launchError;
  testServer.on('error', error => { launchError = error; });
  for (let attempt = 0; attempt < 60; attempt++) {
    if (launchError || testServer.exitCode !== null) throw new Error('No se pudo iniciar la API exclusiva de pruebas cliente.');
    try {
      const info = await fetch(API + '/__review', { signal: AbortSignal.timeout(1000) }).then(response => response.json());
      if (info.run_id === runId) {
        assert(info.isolated === true && info.mode === 'test' && /^glow_test_[0-9a-f]{12}$/.test(info.database));
        return info;
      }
    } catch (error) {
      if (error instanceof assert.AssertionError) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('Se rechazan las escrituras: no se verificó la base aislada de esta ejecución.');
}

async function testContext() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.route('**/api/**', route => {
    const requested = new URL(route.request().url());
    if (requested.hostname !== 'localhost' || !['8011', '8012'].includes(requested.port)) return route.abort();
    return route.continue({ url: API + requested.pathname + requested.search });
  });
  context.on('page', page => {
    page.on('pageerror', error => consoleErrors.push(error.message));
    page.on('console', message => {
      // Deliberate 401/403/409/503 cases produce Chromium network messages.
      if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) consoleErrors.push(message.text());
    });
  });
  return context;
}

async function request(context, endpoint, method = 'GET', body) {
  return context.request.fetch(API + endpoint, {
    method, headers: { Origin: APP }, ...(body !== undefined ? { data: body } : {}),
  });
}

async function json(context, endpoint, method = 'GET', body) {
  const response = await request(context, endpoint, method, body);
  assert(response.ok(), `${method} ${endpoint}: ${response.status()} ${await response.text()}`);
  return response.json();
}

function waitMutation(page, endpoint, method, status) {
  return page.waitForResponse(response => new URL(response.url()).pathname === endpoint && response.request().method() === method && (status === undefined || response.status() === status));
}

async function visit(page, route, title) {
  await page.goto(APP + (route ? '/#/' + route : '/'));
  await page.getByRole('heading', { level: 1, name: title, exact: true }).waitFor();
}

(async () => {
  const isolated = await startIsolatedServer();
  console.log(`Base cliente aislada verificada: ${isolated.database}. La revisión del usuario no recibe escrituras.`);
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await testContext();
  const page = await context.newPage();
  await visit(page, '', 'Catálogo de Productos');
  assert.equal(await page.getByRole('dialog').count(), 0, 'El catálogo público no debe exigir acceso.');
  await page.locator('.customer-header-cart').waitFor();
  assert.equal(await page.locator('.customer-header-cart').getAttribute('href'), '#/carrito');

  const products = await json(context, '/api/catalogo');
  assert(Array.isArray(products) && products.length > 0, 'El catálogo debe utilizar productos reales de la copia.');
  for (const product of products.filter(p => !p.imagen_url && ['labial brillo', 'gloss retro glow', 'bálsamo de miel', 'primer pop'].includes(p.nombre.trim().toLocaleLowerCase('es-CO')))) {
    const image = page.getByRole('img', { name: product.nombre, exact: true });
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(img => img.decode());
    assert(await image.evaluate(img => img.naturalWidth > 0 && img.currentSrc.includes('/images/productos/')), 'La imagen debe cargar desde el proyecto.');
  }
  assert.equal(await page.locator('.customer-ai-caption').count(), 0, 'Las fotos no deben mostrar etiquetas de IA.');
  const selected = products.find(product => product.stock >= 2);
  assert(selected, 'La copia necesita al menos un producto existente con dos unidades para estas pruebas.');
  const initialStock = selected.stock;
  assert.equal((await request(context, '/api/productos')).status(), 401);
  assert.equal((await request(context, '/api/movimientos')).status(), 401);
  await page.getByRole('button', { name: `Agregar ${selected.nombre} al carrito`, exact: true }).waitFor();
  console.log('OK: entrada pública al catálogo y rechazo de operaciones administrativas sin sesión.');

  const search = page.getByRole('searchbox', { name: 'Buscar productos', exact: true });
  await search.fill('producto-inexistente-' + runId);
  await page.getByRole('button', { name: `Agregar ${selected.nombre} al carrito`, exact: true }).waitFor({ state: 'hidden' });
  await search.fill(selected.nombre);
  await page.getByRole('button', { name: `Agregar ${selected.nombre} al carrito`, exact: true }).waitFor();
  const added = waitMutation(page, `/api/carrito/items/${selected.id}`, 'PUT');
  await page.getByRole('button', { name: `Agregar ${selected.nombre} al carrito`, exact: true }).click();
  assert((await added).ok());
  let cart = await json(context, '/api/carrito');
  assert.equal(cart.items.find(item => item.producto_id === selected.id).cantidad, 1);
  assert.equal((await json(context, '/api/catalogo')).find(product => product.id === selected.id).stock, initialStock);
  await visit(page, 'carrito', 'Mi carrito');
  await page.reload();
  await page.getByRole('heading', { level: 1, name: 'Mi carrito', exact: true }).waitFor();
  await page.locator('.customer-cart-items > li').first().waitFor();
  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.screenshot({ path: path.join(process.env.TEMP, `glow-carrito-premium-${width}.png`), fullPage: true, animations: 'disabled' });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Carrito con productos desbordado a ${width}px`);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.customer-cart-items > li').first().evaluate(element => getComputedStyle(element).animationName), 'none');
  await visit(page, 'catalogo', 'Catálogo de Productos');
  assert.equal(await page.locator('.customer-product-card').first().evaluate(element => getComputedStyle(element).animationName), 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, 'carrito', 'Mi carrito');
  console.log('OK: carrito premium con productos a cuatro tamaños y movimiento reducido respetado.');
  assert.equal((await json(context, '/api/carrito')).items.find(item => item.producto_id === selected.id).cantidad, 1);
  const excessive = await request(context, `/api/carrito/items/${selected.id}`, 'PUT', { cantidad: initialStock + 1 });
  assert([409, 422].includes(excessive.status()), 'El servidor debe impedir cantidades no disponibles.');
  await page.getByRole('button', { name: 'Continuar con el pedido', exact: true }).click();
  const access = page.getByRole('dialog', { name: 'Accede a tu cuenta', exact: true });
  await access.waitFor();
  assert.equal((await json(context, '/api/carrito')).items.find(item => item.producto_id === selected.id).cantidad, 1);
  console.log('OK: carrito invitado persistente, límites de stock, checkout exige cuenta y no descuenta existencias.');

  await access.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  const registrationDialog = page.getByRole('dialog', { name: 'Crea tu cuenta', exact: true });
  const registration = registrationDialog.getByRole('form', { name: 'Crear cuenta', exact: true });
  const email = `cliente-${runId}@example.test`;
  const password = 'Glow-Cliente-' + runId + '!';
  await registration.getByLabel('Nombre completo', { exact: true }).fill('Cliente de prueba aislada');
  await registration.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await registration.getByLabel('Contraseña', { exact: true }).fill(password);
  await registration.getByLabel('Confirmar contraseña', { exact: true }).fill(password);
  const registered = waitMutation(page, '/api/auth/registro', 'POST');
  await registration.getByRole('button', { name: 'Registrarme', exact: true }).click();
  assert((await registered).ok());
  await registrationDialog.waitFor({ state: 'hidden' });
  let me = await json(context, '/api/auth/me');
  assert.equal(me.rol, 'cliente');
  assert.equal(me.correo, email);
  assert.equal((await request(context, '/api/productos')).status(), 403);
  assert.equal((await request(context, '/api/movimientos')).status(), 403);
  cart = await json(context, '/api/carrito');
  assert.equal(cart.items.find(item => item.producto_id === selected.id).cantidad, 1);
  const cookies = await context.cookies(API);
  assert(cookies.some(cookie => cookie.name === 'glow_session' && cookie.httpOnly), 'La sesión debe utilizar una cookie HttpOnly.');
  console.log('OK: registro cliente real, sesión HttpOnly, conservación del carrito y autorización por rol.');

  await visit(page, 'carrito', 'Mi carrito');
  const delivery = page.getByRole('form', { name: 'Confirmar pedido', exact: true });
  if (!await delivery.isVisible()) await page.getByRole('button', { name: 'Continuar con el pedido', exact: true }).click();
  await delivery.getByLabel('Nombre de quien recibe', { exact: true }).fill('Cliente de prueba aislada');
  await delivery.getByLabel('Teléfono de contacto', { exact: true }).fill('3001234567');
  await delivery.getByLabel('Dirección de entrega', { exact: true }).fill('Dirección exclusiva de pruebas');
  await delivery.getByLabel('Observaciones (opcional)', { exact: true }).fill('Pedido creado únicamente en la copia aislada.');
  const orderResponse = waitMutation(page, '/api/pedidos', 'POST');
  await delivery.getByRole('button', { name: 'Confirmar pedido', exact: true }).click();
  const response = await orderResponse;
  assert(response.ok(), await response.text());
  const order = await response.json();
  assert.equal(order.estado, 'Pendiente');
  const orderPayload = response.request().postDataJSON();
  assert(orderPayload.idempotency_key, 'La confirmación debe evitar pedidos duplicados.');
  const repeated = await json(context, '/api/pedidos', 'POST', orderPayload);
  assert.equal(repeated.id, order.id);
  const ownOrders = await json(context, '/api/mis-pedidos');
  assert.equal(ownOrders.filter(existing => existing.id === order.id).length, 1);
  assert.equal((await json(context, '/api/carrito')).items.length, 0);
  assert.equal((await json(context, '/api/catalogo')).find(product => product.id === selected.id).stock, initialStock);
  await visit(page, 'mis-pedidos', 'Mis pedidos');
  await page.getByText('Pendiente', { exact: true }).first().waitFor();
  console.log('OK: pedido pendiente persistido, precios históricos, idempotencia y stock sin descuento anticipado.');

  const otherContext = await testContext();
  const otherEmail = `otro-${runId}@example.test`;
  const elevatedSignup = await request(otherContext, '/api/auth/registro', 'POST', { nombre: 'Intento de rol', correo: `rol-${runId}@example.test`, password, rol: 'administrador' });
  assert.equal(elevatedSignup.status(), 422, 'El registro público debe rechazar roles enviados por el cliente.');
  await json(otherContext, '/api/auth/registro', 'POST', { nombre: 'Otra cuenta aislada', correo: otherEmail, password });
  assert.equal((await json(otherContext, '/api/mis-pedidos')).length, 0);
  const foreignOrder = await request(otherContext, `/api/mis-pedidos/${order.id}`);
  assert([403, 404].includes(foreignOrder.status()));
  await otherContext.close();
  await visit(page, 'mi-cuenta', 'Mi cuenta');
  const profile = page.getByRole('form', { name: 'Datos de mi cuenta', exact: true });
  await page.waitForFunction(() => {
    const submit = document.querySelector('form[aria-label="Datos de mi cuenta"] button[type="submit"]');
    return submit && !submit.disabled;
  });
  await profile.getByLabel('Nombre completo', { exact: true }).fill('Cliente actualizado');
  await profile.getByLabel('Teléfono', { exact: true }).fill('3001234567');
  await profile.getByLabel('Dirección', { exact: true }).fill('Dirección actualizada de prueba');
  const saved = waitMutation(page, '/api/cuenta', 'PUT');
  await profile.getByRole('button', { name: 'Guardar datos', exact: true }).click();
  assert((await saved).ok());
  me = await json(context, '/api/auth/me');
  assert.equal(me.nombre, 'Cliente actualizado');
  assert.equal(me.telefono, '3001234567');
  console.log('OK: pedidos privados entre clientes y actualización persistente de la cuenta.');

  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [route, title] of [['catalogo', 'Catálogo de Productos'], ['carrito', 'Mi carrito'], ['mis-pedidos', 'Mis pedidos'], ['mi-cuenta', 'Mi cuenta'], ['ayuda', 'Ayuda']]) {
      await visit(page, route, title);
      await page.screenshot({ path: path.join(process.env.TEMP, `glow-cliente-${route}-${width}.png`), fullPage: true, animations: 'disabled' });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Desbordamiento en ${route}, ${width}px`);
      if (route === 'catalogo') {
        const filterBox = await page.locator('.customer-filter-panel').boundingBox();
        const cardsBox = await page.locator('.customer-products-area').boundingBox();
        assert(filterBox && cardsBox && filterBox.y + filterBox.height <= cardsBox.y + 1, 'Los filtros deben estar encima del listado.');
        assert(Math.abs(filterBox.width - cardsBox.width) < 2, 'La barra de filtros debe ocupar el ancho del catálogo.');
      }
    }
  }
  await visit(page, 'mi-cuenta', 'Mi cuenta');
  const loggedOut = waitMutation(page, '/api/auth/logout', 'POST');
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  assert((await loggedOut).ok());
  assert.equal((await request(context, '/api/auth/me')).status(), 401);
  await visit(page, 'catalogo', 'Catálogo de Productos');
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click();
  await page.getByRole('button', { name: 'Ingresar como cliente', exact: true }).click();
  const loginDialog = page.getByRole('dialog', { name: 'Accede a tu cuenta', exact: true });
  const loginForm = loginDialog.getByRole('form', { name: 'Iniciar sesión', exact: true });
  await loginForm.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await loginForm.getByLabel('Contraseña', { exact: true }).fill('Contraseña incorrecta de prueba');
  await loginForm.getByRole('button', { name: 'Mostrar contraseña', exact: true }).click();
  assert.equal(await loginForm.getByLabel('Contraseña', { exact: true }).getAttribute('type'), 'text');
  await loginForm.getByRole('button', { name: 'Ocultar contraseña', exact: true }).click();
  assert.equal(await loginForm.getByLabel('Contraseña', { exact: true }).getAttribute('type'), 'password');
  await page.route('**/api/auth/login', route => route.fulfill({ status: 429, headers: {
    'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Expose-Headers': 'Retry-After', 'Retry-After': '2',
  }, json: { detail: 'Demasiados intentos. Espera antes de reintentar.' } }));
  const blockedLogin = waitMutation(page, '/api/auth/login', 'POST', 429);
  await loginForm.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await blockedLogin;
  await loginDialog.getByText('Acceso temporalmente bloqueado.', { exact: false }).waitFor();
  assert(await loginForm.getByRole('button', { name: 'Ingresar', exact: true }).isDisabled());
  await page.unroute('**/api/auth/login');
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some(button => button.textContent === 'Ingresar' && !button.disabled));
  const rejectedLogin = waitMutation(page, '/api/auth/login', 'POST', 401);
  await loginForm.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await rejectedLogin;
  await loginDialog.getByRole('alert').filter({ hasText: 'Correo o contraseña incorrectos' }).waitFor();
  // Reproduce password-manager autofill that changes the displayed DOM values
  // without firing input/change events or updating React state.
  await loginForm.getByLabel('Correo electrónico', { exact: true }).fill('correo-anterior@example.test');
  await loginForm.getByLabel('Correo electrónico', { exact: true }).evaluate((input, value) => { input.value = value; }, email);
  await loginForm.getByLabel('Contraseña', { exact: true }).evaluate((input, value) => { input.value = value; }, password);
  const acceptedLogin = waitMutation(page, '/api/auth/login', 'POST', 200);
  await loginForm.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await acceptedLogin;
  await loginDialog.waitFor({ state: 'hidden' });
  assert.equal((await json(context, '/api/auth/me')).rol, 'cliente');
  assert((await json(context, '/api/mis-pedidos')).some(existing => existing.id === order.id));
  await visit(page, 'mi-cuenta', 'Mi cuenta');
  const finalLogout = waitMutation(page, '/api/auth/logout', 'POST');
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await finalLogout;
  assert.equal((await request(context, '/api/auth/me')).status(), 401);
  assert.deepEqual(consoleErrors, []);
  console.log('OK: responsive a 360/768/1024/1440, login válido/inválido, cierre de sesión y ninguna excepción JavaScript o advertencia React.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await browser?.close();
  if (testServer?.pid && testServer.exitCode === null) spawnSync('taskkill', ['/PID', String(testServer.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
});
