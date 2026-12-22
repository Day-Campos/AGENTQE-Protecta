import { test } from '@playwright/test';
import { propagarPolizasAProcesos, resumenAsignacionProcesos } from '../tests/support/data/sctr-procesos.excel';

/**
 * Sin navegador: vuelve a copiar las pólizas de la hoja Emisión a Inclusión, Exclusión, Neteo y Renovación según los colores
 * de la Grilla (lo mismo que hace la emisión al terminar). Útil si se corrigió Emisión a mano. `npm run sctr:asignar-polizas`
 */
test('Asignar pólizas de Emisión a los procesos', () => {
    console.log(resumenAsignacionProcesos(propagarPolizasAProcesos()));
});
