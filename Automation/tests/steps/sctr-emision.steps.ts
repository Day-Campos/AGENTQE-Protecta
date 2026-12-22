import fs from 'fs';
import { expect } from '@playwright/test';
import { Given, When, Then } from '../fixtures/fixture';
import { RUTA_SCTR_GENERAL } from '../support/data/sctr-general.excel';
import { ResultadoEjecucionEmision, SctrEmisionFlow } from '../flows/sctr-emision.flow';
import { propagarPolizasAProcesos, resumenAsignacionProcesos } from '../support/data/sctr-procesos.excel';

/** Copia las pólizas de Emisión a los procesos; si el Excel está abierto, solo avisa. */
async function copiarPolizasAProcesos($testInfo: { attach: (n: string, o: { body: string; contentType: string }) => Promise<void> }) {
    try {
        const texto = resumenAsignacionProcesos(propagarPolizasAProcesos());
        console.log('[SCTR-EMISION] ' + texto);
        await $testInfo.attach('Pólizas copiadas a procesos', { body: texto, contentType: 'text/plain' });
    } catch (e) {
        console.log(`[SCTR-EMISION] No se pudieron copiar las pólizas a Inclusión/Exclusión/Neteo/Renovación (¿Excel abierto?): ${(e as Error).message}. Luego ejecuta: npm run sctr:asignar-polizas`);
    }
}

function resultadoDe(flow: SctrEmisionFlow): ResultadoEjecucionEmision {
    if (!flow.resultado) throw new Error('La ejecución de la emisión SCTR General no se inició');
    return flow.resultado;
}

// ---------- Dado ----------
/** Este escenario emite pólizas reales: solo corre con `npm run test:sctr-general:emision` (SCTR_EMISION_RUN=1), no con `npm test`. */
Given('el Excel SCTR-General con las cotizaciones listas para emitir', async ({ $test }) => {
    $test.skip(process.env.SCTR_EMISION_RUN !== '1', 'La emisión SCTR General emite pólizas reales: ejecútala con npm run test:sctr-general:emision');
    expect(fs.existsSync(RUTA_SCTR_GENERAL), `No existe el Excel ${RUTA_SCTR_GENERAL}`).toBe(true);
});

// ---------- Cuando ----------
When('se ejecutan los casos de la hoja Emisión de SCTR-General', async ({ sctrEmisionFlow, $testInfo }) => {
    // Al terminar (aunque la corrida falle a mitad) las pólizas pasan a Inclusión, Exclusión, Neteo y Renovación según la Grilla
    const r = await sctrEmisionFlow.ejecutar().finally(() => copiarPolizasAProcesos($testInfo));

    // Mismo nombre y forma de adjunto que la hoja Cotización: el reporte HTML/PDF lo expande en un caso por fila
    const resumen = {
        fechaHora: r.fechaHora, excel: r.ruta,
        erroresDeSesion: r.erroresDeSesion.map((e) => ({ usuario: e.usuario, causa: e.causa })),
        filas: r.filas.map((f) => ({
            nro: f.fila.nro, nombreCaso: f.fila.nombreCaso, filaExcel: f.fila.filaExcel, usuario: f.fila.usuario, generaCotizacion: f.fila.generaEmision,
            veredicto: f.veredicto, numeroCotizacion: f.fila.nroCotizacion, escritoEnExcel: f.escritoEnExcel,
            polizaSalud: f.polizaSalud, polizaPension: f.polizaPension,
            omitida: f.omitida, detalle: f.detalle, resultadoEsperado: f.fila.resultadoEsperado,
        })),
    };
    await $testInfo.attach('Reporte de ejecución SCTR General', { body: JSON.stringify(resumen, null, 2), contentType: 'application/json' });
    console.log('[SCTR-EMISION] ' + (r.filas.map((f) => `${f.fila.nro}: ${f.veredicto}${f.polizaSalud ? ` Salud ${f.polizaSalud}` : ''}${f.polizaPension ? ` Pensión ${f.polizaPension}` : ''}${f.omitida ? ` (${f.omitida})` : ''}`).join(' | ') || 'sin filas'));

    for (const e of r.erroresDeSesion) if (e.captura?.length) await $testInfo.attach(`Fallo de autenticación - ${e.usuario}`, { body: e.captura, contentType: 'image/png' });
    for (const f of r.filas) for (const e of f.evidencias) if (e.imagen.length) await $testInfo.attach(`${f.fila.nro} - ${e.nombre}`, { body: e.imagen, contentType: 'image/png' });
    for (const f of r.filas) console.log(`[SCTR-EMISION] ${f.fila.nro} notas:\n  ${f.notas.join('\n  ') || '-'}`);
    // Detalle de cada paso (mensajes de la aplicación) para el que ejecuta por consola
    await $testInfo.attach('Notas de emisión', { body: r.filas.map((f) => `${f.fila.nro} (${f.veredicto}):\n  ${f.notas.join('\n  ') || '-'}`).join('\n'), contentType: 'text/plain' });
});

// ---------- Entonces ----------
Then('ninguna sesión de usuario falló al autenticarse en la emisión', async ({ sctrEmisionFlow }) => {
    expect(resultadoDe(sctrEmisionFlow).erroresDeSesion.map((e) => e.causa)).toEqual([]);
});

Then('los casos de emisión terminan como indica su resultado esperado', async ({ sctrEmisionFlow }) => {
    const falladas = resultadoDe(sctrEmisionFlow).filas.filter((f) => f.veredicto === 'Fallo');
    expect(falladas.map((f) => `${f.fila.nro}: ${f.detalle ?? 'Fallo'}`)).toEqual([]);
});

Then('las pólizas emitidas quedan registradas en el Excel', async ({ sctrEmisionFlow }) => {
    const sinEscribir = resultadoDe(sctrEmisionFlow).filas.filter((f) => (f.polizaSalud || f.polizaPension) && f.fila.generaEmision && !f.escritoEnExcel);
    expect(sinEscribir.map((f) => f.fila.nro)).toEqual([]);
});
