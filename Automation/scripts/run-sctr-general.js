// Ejecuta SCTR General (crea cotizaciones y emite pólizas reales).
//   npm run test:sctr-general                 -> hoja Cotización (las filas EX-xxx abastecen la emisión y no van al reporte)
//   npm run test:sctr-general:emision         -> hoja Emisión (usa los Nro Cotizacion ya copiados en la hoja Emisión)
//   npm run test:sctr-general:completo        -> Cotización y luego Emisión
// Opciones: --todos (reejecuta cotizaciones que ya tienen número y sobrescribe) | --emision | --completo
// Filtros opcionales (variables de entorno): SCTR_GENERAL_NROS="CP-001,CP-007" SCTR_GENERAL_USUARIO="Comercial EPS"
//   SCTR_GENERAL_REEJECUTAR=1 (cotización) SCTR_EMISION_REEJECUTAR=1 (emisión de filas que ya tienen póliza) SCTR_EMISION_TRAMA=<ruta>
const { spawnSync } = require('child_process');
const arg = (n) => process.argv.includes(n);
const todos = arg('--todos');
const base = { ...process.env, ENV: process.env.ENV || 'qa' };
const run = (cmd, args, env) => spawnSync(cmd, args, { stdio: 'inherit', env, shell: true }).status;
function fase(tag, extra) {
  const env = { ...base, ...extra };
  const st = run('npx', ['bddgen', '--tags', `"${tag} and @web"`], env);
  return st === 0 ? run('npx', ['playwright', 'test', '--project=chromium', '--workers=1', '--retries=0'], env) : st;
}
const cotizacion = () => fase('@SCTR-GENERAL', { SCTR_GENERAL_RUN: '1', ...(todos ? { SCTR_GENERAL_REEJECUTAR: '1' } : {}) });
const emision = () => fase('@SCTR-GENERAL-EMISION', { SCTR_EMISION_RUN: '1' });
let st;
if (arg('--emision')) st = emision();
else if (arg('--completo')) { st = cotizacion(); if (st !== 0) console.log('\n[SCTR-GENERAL] Cotización terminó con fallos; se continúa con la emisión de las cotizaciones disponibles.'); st = emision() || st; }
else st = cotizacion();
process.exit(st ?? 1);
