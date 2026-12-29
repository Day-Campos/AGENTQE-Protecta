import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';
import { environment } from '../tests/support/environment';

// Reporte oficial (HTML + PDF + JSON de pdf-report-kit) por proceso, con una fila por caso y sus capturas.
// Cada proceso tiene su carpeta: no pisa el reporte de Emisión.
const reportKit = resolve(__dirname, '../../pdf-report-kit/reporter.cjs');
// Un solo reporte por proceso con todos sus casos (lote + validaciones): sctr:inclusion, sctr:inclusion:validaciones y
// sctr:reporte:inclusion escriben en reports/procesos/inclusion-reporte/.
const args = process.argv.slice(2);
const clave = args.includes('reporte-proceso') && args.includes('--grep') ? args[args.indexOf('--grep') + 1]
  : args.find((a) => /^[a-z]+-(lote|validaciones)$/i.test(a))?.split('-')[0];
const NOMBRES: Record<string, string> = { inclusion: 'Inclusión', exclusion: 'Exclusión', neteo: 'Neteo', renovacion: 'Renovación', anulacion: 'Anulación' };
const proceso = clave ? NOMBRES[clave] ?? clave : 'procesos';

export default defineConfig({
  testDir: '.', timeout: 10 * 60_000, workers: 1, retries: 0,
  reporter: [
    ['list'],
    [reportKit, {
      projectName: `SCTR - ${proceso}`,
      projectType: 'web',
      outputDir: resolve(__dirname, '../reports/procesos', clave ? `${clave}-reporte` : 'explora'),
    }],
  ],
  use: { baseURL: environment.baseUrl, headless: false, actionTimeout: 30_000, navigationTimeout: 90_000, ...devices['Desktop Chrome'] },
});
