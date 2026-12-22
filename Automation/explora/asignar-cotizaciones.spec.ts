import { test } from '@playwright/test';
import { propagarCotizacionesAEmision, resumenCopiaEmision } from '../tests/support/data/sctr-procesos.excel';

/**
 * Sin navegador: copia a la hoja Emisión las cotizaciones de la hoja Cotización que aún no están allí, según los colores de la
 * Grilla (lo mismo que hace la cotización al terminar). Útil si la cotización se cortó o el Excel estaba abierto.
 * Cada número va a la siguiente fila de Emisión de su color que esté vacía o tenga un número de un ciclo anterior; en esas filas
 * se borran las pólizas para que la emisión las vuelva a emitir. Antes de escribir guarda un respaldo en reports/respaldos.
 * `npm run sctr:asignar-cotizaciones`
 */
test('Asignar cotizaciones de Cotización a Emisión', () => {
    console.log(resumenCopiaEmision(propagarCotizacionesAEmision()));
});
