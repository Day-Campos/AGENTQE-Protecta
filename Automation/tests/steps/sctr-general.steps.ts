import fs from 'fs';
import { expect } from '@playwright/test';
import { Given, When, Then } from '../fixtures/fixture';
import { environment } from '../support/environment';
import { registrarCotizaciones } from '../support/sctr/registro-cotizaciones';
import { RUTA_SCTR_GENERAL, esFilaExtra } from '../support/data/sctr-general.excel';
import { propagarCotizacionesAEmision, resumenCopiaEmision } from '../support/data/sctr-procesos.excel';

/** Copia a Emisión toda cotización vigente que aún no esté allí (las naranjas no); si el Excel está abierto, solo avisa. */
async function copiarCotizacionesAEmision($testInfo: { attach: (n: string, o: { body: string; contentType: string }) => Promise<void> }) {
    try {
        const texto = resumenCopiaEmision(propagarCotizacionesAEmision());
        console.log('[SCTR-GENERAL] ' + texto);
        await $testInfo.attach('Cotizaciones copiadas a Emisión', { body: texto, contentType: 'text/plain' });
    } catch (e) {
        console.log(`[SCTR-GENERAL] No se pudieron copiar los números a la hoja Emisión (¿Excel abierto?): ${(e as Error).message}. Luego ejecuta: npm run sctr:asignar-cotizaciones`);
    }
}
import { ResultadoEjecucionGeneral, SctrGeneralFlow } from '../flows/sctr-general.flow';

function resultadoDe(flow: SctrGeneralFlow): ResultadoEjecucionGeneral {
    if (!flow.resultado) throw new Error('La ejecución de SCTR General no se inició');
    return flow.resultado;
}

// ---------- Dado ----------
/** Este escenario crea cotizaciones reales: solo corre con `npm run test:sctr-general` (SCTR_GENERAL_RUN=1), no con `npm test`. */
Given('el Excel SCTR-General con los casos cargados', async ({ $test }) => {
    $test.skip(process.env.SCTR_GENERAL_RUN !== '1', 'SCTR General crea cotizaciones reales: ejecútalo con npm run test:sctr-general');
    expect(fs.existsSync(RUTA_SCTR_GENERAL), `No existe el Excel ${RUTA_SCTR_GENERAL}`).toBe(true);
});

// ---------- Cuando ----------
When('se ejecutan los casos de la hoja Cotización de SCTR-General', async ({ sctrGeneralFlow, $testInfo }) => {
    // Al terminar (aunque la corrida falle a mitad) las cotizaciones nuevas pasan a Emisión según su color en la Grilla
    const r = await sctrGeneralFlow.ejecutar().finally(() => copiarCotizacionesAEmision($testInfo));
    // Las filas EX-xxx solo abastecen la emisión: se ejecutan y escriben su número, pero no van al reporte HTML/PDF
    const enReporte = r.filas.filter((f) => !esFilaExtra(f.fila.nro));

    const resumen = {
        fechaHora: r.fechaHora, excel: r.ruta,
        erroresDeSesion: r.erroresDeSesion.map((e) => ({ usuario: e.usuario, causa: e.causa })),
        filas: enReporte.map((f) => ({
            nro: f.fila.nro, nombreCaso: f.fila.nombreCaso, filaExcel: f.fila.filaExcel, usuario: f.fila.usuario, generaCotizacion: f.fila.generaCotizacion,
            veredicto: f.veredicto, numeroCotizacion: f.numeroCotizacion, escritoEnExcel: f.escritoEnExcel,
            omitida: f.omitida, detalle: f.detalle, resultadoEsperado: f.fila.resultadoEsperado,
        })),
    };
    await $testInfo.attach('Reporte de ejecución SCTR General', { body: JSON.stringify(resumen, null, 2), contentType: 'application/json' });
    console.log('[SCTR-GENERAL] ' + (r.filas.map((f) => `${f.fila.nro}: ${f.veredicto}${f.numeroCotizacion ? ` N° ${f.numeroCotizacion}` : ''}${f.omitida ? ` (${f.omitida})` : ''}`).join(' | ') || 'sin filas'));

    for (const e of r.erroresDeSesion) if (e.captura?.length) await $testInfo.attach(`Fallo de autenticación - ${e.usuario}`, { body: e.captura, contentType: 'image/png' });
    for (const e of r.evidencias) await $testInfo.attach(e.nombre, { body: e.imagen, contentType: 'image/png' });
    for (const f of enReporte) {
        const nombre = `${f.fila.nro}`;
        for (const e of f.evidenciasPrevias ?? []) await $testInfo.attach(`${nombre} - ${e.nombre}`, { body: e.imagen, contentType: 'image/png' });
        const b = f.base;
        if (!b) continue;
        for (const e of b.evidencias) await $testInfo.attach(`${nombre} - ${e.nombre}`, { body: e.imagen, contentType: 'image/png' });
        for (const [i, v] of b.validaciones.entries()) await $testInfo.attach(`${nombre} - Validación ${i + 1} (${v.momento})`, { body: v.captura, contentType: 'image/png' });
        if (b.capturaFallo) await $testInfo.attach(`${nombre} - Captura del punto de fallo`, { body: b.capturaFallo, contentType: 'image/png' });
    }
    // Respaldo del número de cotización aunque el Excel estuviera bloqueado
    const creadas = registrarCotizaciones(environment.nombre, r.filas.filter((f) => f.numeroCotizacion)
        .map((f) => ({ caso: `SCTR-General ${f.fila.nro}`, fila: f.fila.filaExcel, producto: f.fila.productos, numero: f.numeroCotizacion! })));
    if (creadas) await $testInfo.attach('Cotizaciones creadas', { body: creadas, contentType: 'text/plain' });
});

// ---------- Entonces ----------
Then('ninguna sesión de usuario falló al autenticarse', async ({ sctrGeneralFlow }) => {
    expect(resultadoDe(sctrGeneralFlow).erroresDeSesion.map((e) => e.causa)).toEqual([]);
});

Then('los casos que generan cotización terminan con éxito y su número queda en el Excel', async ({ sctrGeneralFlow }) => {
    const falladas = resultadoDe(sctrGeneralFlow).filas.filter((f) => f.fila.generaCotizacion && !f.omitida && (f.veredicto === 'Fallo' || (f.numeroCotizacion && !f.escritoEnExcel)));
    expect(falladas.map((f) => `${f.fila.nro}: ${f.veredicto}${f.detalle ? ` · ${f.detalle}` : ''}`)).toEqual([]);
});

Then('los casos de validación registraron el mensaje de la aplicación', async ({ sctrGeneralFlow }) => {
    // Llegan hasta "Generar" y lo pulsan: el mensaje final queda en el detalle del reporte; no se exige un resultado concreto.
    const sinRegistro = resultadoDe(sctrGeneralFlow).filas.filter((f) => !f.fila.generaCotizacion && !f.omitida && !f.detalle);
    expect(sinRegistro.map((f) => f.fila.nro)).toEqual([]);
});
