import { test } from '@playwright/test';
import { adjuntarReporteProceso, HOJA_DE, ClaveProceso } from '../tests/support/reporte-proceso';

/**
 * Regenera el reporte HTML/PDF de un proceso (todos sus casos: lote + validaciones) SIN ejecutar nada en la aplicación,
 * desde los resultados.json y las capturas guardadas en reports/procesos/<proceso>-lote y <proceso>-validaciones.
 *   npm run sctr:reporte:inclusion   (o :exclusion, :neteo, :renovacion) → reports/procesos/<proceso>-reporte/
 */
for (const clave of Object.keys(HOJA_DE) as ClaveProceso[]) {
    test(`Reporte ${clave} desde resultados guardados`, async ({}, testInfo) => {
        await adjuntarReporteProceso(testInfo, clave);
    });
}
