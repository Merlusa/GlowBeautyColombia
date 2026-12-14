/* Run existing checks sequentially. Writes tests only to guarded local copies. */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'docs/evidencias/resultados');
fs.mkdirSync(output, { recursive: true });
const started = new Date().toISOString();
const python = path.join(root, 'backend/.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const checks = [
  ['compilacion', process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'npm', process.platform === 'win32' ? ['/d', '/s', '/c', 'npm run build --prefix frontend'] : ['run', 'build', '--prefix', 'frontend'], root],
  ['backend', python, ['-B', '-m', 'unittest', 'discover', '-s', 'tests', '-v'], path.join(root, 'backend')],
  ['cliente', process.execPath, ['frontend/tests/customer.browser.cjs'], root],
  ['administrador', process.execPath, ['frontend/tests/admin.browser.cjs'], root],
];
const results = [];
for (const [name, command, args, cwd] of checks) {
  console.log(`Ejecutando ${name}...`);
  const result = spawnSync(command, args, {
    cwd, windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });
  const log = (result.stdout || '') + (result.stderr || '') + (result.error ? `\n${result.error.message}` : '');
  fs.writeFileSync(path.join(output, `${name}.log`), log, 'utf8');
  const passed = result.status === 0 && !result.error;
  results.push({ nombre: name, aprobado: passed, codigo: result.status });
  console.log(`${name}: ${passed ? 'APROBADO' : 'FALLIDO'}`);
  // Continue independent checks to report all available results. Suites share
  // port 8012 and must never run in parallel.
}
fs.writeFileSync(path.join(output, 'verificacion.json'), JSON.stringify({
  inicio: started, fin: new Date().toISOString(), resultados: results,
  alcance: 'Local. Backend y navegador usan PostgreSQL aislado; no producción.',
}, null, 2) + '\n');
process.exitCode = results.every(result => result.aprobado) ? 0 : 1;
