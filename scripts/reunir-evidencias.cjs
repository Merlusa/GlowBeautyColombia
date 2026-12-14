/* Copy only screenshots generated during the last successful isolated run. */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'docs/evidencias/capturas');
const verification = JSON.parse(fs.readFileSync(path.join(root, 'docs/evidencias/resultados/verificacion.json'), 'utf8'));
if (!verification.resultados.every(check => check.aprobado)) throw new Error('No se reúnen capturas de una ejecución fallida.');
const captures = [
  ['glow-inicio-1440.png', 'panel-admin-1440.png'],
  ['glow-productos-1440.png', 'productos-1440.png'],
  ['glow-productos-nuevo-1440.png', 'producto-nuevo-1440.png'],
  ['glow-productos-categorias-1440.png', 'categorias-1440.png'],
  ['glow-productos-marcas-1440.png', 'marcas-1440.png'],
  ['glow-acceso-administrativo.png', 'acceso-administrativo.png'],
  ['glow-inventario-antes.png', 'inventario-antes.png'],
  ['glow-inventario-stock-insuficiente.png', 'inventario-stock-insuficiente.png'],
  ['glow-inventario-entrada.png', 'inventario-entrada.png'],
  ['glow-inventario-salida.png', 'inventario-salida.png'],
  ['glow-carrito-premium-1440.png', 'carrito-1440.png'],
  ['glow-carrito-premium-360.png', 'carrito-360.png'],
  ['glow-cliente-mis-pedidos-1440.png', 'pedidos-cliente-1440.png'],
  ['glow-cliente-mi-cuenta-1440.png', 'cuenta-cliente-1440.png'],
  ['glow-vendedor-1440.png', 'vendedor-1440.png'],
  ['glow-vendedor-360.png', 'vendedor-360.png'],
];
fs.mkdirSync(output, { recursive: true });
const manifest = [];
for (const [sourceName, destination] of captures) {
  const source = path.join(process.env.TEMP, sourceName);
  if (fs.statSync(source).mtimeMs < Date.parse(verification.inicio)) throw new Error(`Captura desactualizada: ${sourceName}`);
  fs.copyFileSync(source, path.join(output, destination));
  manifest.push({ archivo: destination, procedencia: 'Pruebas automatizadas con PostgreSQL aislado', sha256: createHash('sha256').update(fs.readFileSync(source)).digest('hex') });
}
for (const width of [360, 768, 1024, 1440]) {
  const filename = `catalogo-local-${width}.png`;
  manifest.push({ archivo: filename, procedencia: 'Revisión local: tres productos originales; inicialización de carrito interceptada', sha256: createHash('sha256').update(fs.readFileSync(path.join(output, filename))).digest('hex') });
}
fs.writeFileSync(path.join(output, 'manifiesto.json'), JSON.stringify({ generado: new Date().toISOString(), ejecucion: verification.inicio, capturas: manifest }, null, 2) + '\n');
console.log(`${manifest.length} capturas reunidas con procedencia y SHA-256.`);
