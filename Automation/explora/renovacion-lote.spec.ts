import { test, Page, Locator } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { leerXlsx } from '../tests/support/data/xlsx.reader';
import { SctrLoginPage } from '../tests/pages/sctr-login.page';
import { credencialesDeUsuario } from '../tests/support/sctr-general/usuarios';
import { leerCasosProceso } from '../tests/support/data/sctr-procesos.excel';
import { ConsolaEjecucion, casosPendientes } from '../tests/support/consola';
import { adjuntarReporteProceso } from '../tests/support/reporte-proceso';

/**
 * Renovación SCTR en lote (pago a Crédito si lo pide): pestaña RENOVAR y trama TRAMA 1.
 * Si sale el mensaje de "¿desea modificar datos?" se responde No.
 */
const OUT = path.resolve(__dirname, '../reports/procesos/renovacion-lote');
const TRAMA = path.resolve(__dirname, '../tests/resources/upload/TRAMA 1.xlsx');
const RESULTADOS = `${OUT}/resultados.json`;
fs.mkdirSync(OUT, { recursive: true });
// Casos y pólizas desde la hoja "Renovación" de SCTR-General.xlsx (la emisión las copia ahí según la Grilla). Solo los "Generar …" con póliza.
const casos = leerCasosProceso('Renovación')
    .filter((c) => /^\s*generar/i.test(c.nombre) && c.poliza)
    .filter((c) => !process.env.CASOS || process.env.CASOS.split(',').includes(c.nro));

const hora = () => new Date().toTimeString().slice(0, 8);
// Consola resumida: una línea de color por caso y el tiempo total; el detalle solo con SCTR_DETALLE=1
const consola = new ConsolaEjecucion('RENOVACIÓN');
const log = (nro: string, m: string) => consola.detalle(nro, m);

function ventana(page: Page): Locator { return page.locator('[role=dialog], .swal2-popup, .modal.show').filter({ visible: true }).last(); }
async function textoVentana(page: Page) { const v = ventana(page); return (await v.isVisible().catch(() => false)) ? (await v.innerText().catch(() => '')).replace(/\s+/g, ' ').trim() : ''; }
function boton(page: Page, re: RegExp) { return page.locator('[role=dialog] button, .swal2-popup button, .modal.show button').filter({ hasText: re }).filter({ visible: true }).first(); }
async function pulsar(page: Page, re: RegExp) { const b = boton(page, re); if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 5_000 }).catch(() => undefined); return true; } return false; }
async function sinCarga(page: Page, ms = 120_000) { await page.locator('div.loadingScreen').first().waitFor({ state: 'hidden', timeout: ms }).catch(() => undefined); }

async function login(page: Page) {
    const lp = new SctrLoginPage(page);
    const c = credencialesDeUsuario('Comercial');
    for (let i = 1; i <= 3; i++) {
        await lp.abrir(); await lp.ingresarCredenciales(c.usuario, c.contrasena);
        if ((await lp.esperarResultado(i < 3 ? 25_000 : 60_000).catch(() => 'x')) === 'ok') { await sinCarga(page, 30_000); return; }
    }
    throw new Error('No se pudo iniciar sesión');
}

async function irPorMenu(page: Page) {
    const op = (n: string) => page.getByRole('listitem').getByRole('button', { name: n, exact: true });
    if (!(await op('Consulta de Transacciones SCTR').isVisible().catch(() => false))) {
        if (!(await op('Póliza').first().isVisible().catch(() => false))) await op('SCTR').first().click();
        await op('Póliza').first().click();
    }
    await op('Consulta de Transacciones SCTR').click();
    await page.waitForURL(/consulta-polizas/, { timeout: 60_000 });
}

/** Consulta de Transacciones SCTR por el menú. Si la página queda en blanco o bloqueada, se vuelve a entrar (login) y se reintenta. */
async function irAConsulta(page: Page) {
    await page.keyboard.press('Escape').catch(() => undefined);
    for (let i = 0; i < 3 && (await ventana(page).isVisible().catch(() => false)); i++) { await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar)\s*$/i); await page.waitForTimeout(500); }
    for (let intento = 1; intento <= 3; intento++) {
        try {
            const menu = await page.getByRole('listitem').getByRole('button', { name: 'SCTR', exact: true }).first().waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false);
            if (!menu) { log('-', `página en blanco o sin menú: se vuelve a entrar`); await login(page); }
            await irPorMenu(page);
            await sinCarga(page);
            return;
        } catch (e) {
            log('-', `no se pudo abrir Consulta de Transacciones (${(e as Error).message.split('\n')[0].slice(0, 100)}); se vuelve a entrar`);
            await login(page);
        }
    }
    throw new Error('No se pudo abrir Consulta de Transacciones SCTR');
}

async function abrirInclusion(page: Page, poliza: string) {
    await irAConsulta(page);
    const campo = page.locator('input[type=text]').filter({ visible: true }).first();
    await campo.fill(poliza);
    await page.getByRole('button', { name: /^\s*buscar\s*$/i }).filter({ visible: true }).first().click();
    await sinCarga(page, 60_000);
    const radio = page.locator('input[type=radio][name="policy"]').filter({ visible: true }).first();
    await radio.waitFor({ state: 'visible', timeout: 60_000 });
    await radio.check({ force: true }).catch(() => radio.click({ force: true }));
    await page.locator('label').filter({ hasText: /^\s*renovar\s*$/i }).filter({ visible: true }).first().click();
    // Tras EXCLUIR: o navega al formulario, o la plataforma muestra un mensaje (error de la póliza) → se guarda y se sigue
    for (const fin = Date.now() + 60_000; Date.now() < fin && /consulta-polizas/.test(page.url());) {
        const t = await textoVentana(page);
        if (t && /modifica/i.test(t)) {
            log('MODAL', t.slice(0, 200));
            const nro = (globalThis as { nroActual?: string }).nroActual ?? 'caso';
            await page.screenshot({ path: `${OUT}/${nro}-modal-modificar.png` }).catch(() => undefined);
            await pulsar(page, /^\s*no\s*$/i);
            await page.waitForTimeout(1_000);
            continue;
        }
        if (t) {
            const nro = (globalThis as { nroActual?: string }).nroActual ?? 'caso';
            await page.screenshot({ path: `${OUT}/${nro}-error-apertura.png`, fullPage: true }).catch(() => undefined);
            // Se cierra con la X (no se entra a "Ir a consultar cotizaciones")
            if (!(await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i))) {
                const x = ventana(page).locator('button.close, .swal2-close, [aria-label*="close" i], [aria-label*="cerrar" i]').first();
                if (await x.isVisible().catch(() => false)) await x.click({ timeout: 5_000 }).catch(() => undefined);
                else await page.keyboard.press('Escape').catch(() => undefined);
            }
            throw new Error(`La aplicación respondió al pulsar RENOVAR: ${t.slice(0, 250)}`);
        }
        await page.waitForTimeout(500);
    }
    await page.waitForURL(u => !/consulta-polizas/.test(u.toString()), { timeout: 5_000 });
    log('URL', page.url());
    await cancelarEstadoCuenta(page);
}

/** El formulario tarda ~20 s y muestra "¿Desea descargar su Estado de Cuenta?": se pulsa Cancelar. */
async function cancelarEstadoCuenta(page: Page) {
    // Espera el aviso, pero no más de lo necesario: si el formulario ya cargó (campo de trama presente y sin carga 3 s), sigue
    const archivo = page.locator('input[type=file]').first();
    let listo = 0;
    for (const fin = Date.now() + 120_000; Date.now() < fin;) {
        if (await ventana(page).isVisible().catch(() => false)) break;
        const cargando = await page.locator('div.loadingScreen').first().isVisible().catch(() => false);
        listo = !cargando && (await archivo.count()) ? listo + 1 : 0;
        if (listo >= 6) break;
        await page.waitForTimeout(500);
    }
    for (let i = 0; i < 3; i++) {
        const t = await textoVentana(page);
        if (!t) break;
        if (/estado de cuenta/i.test(t)) await pulsar(page, /^\s*cancelar\s*$/i);
        else if (/modifica/i.test(t)) { log('MODAL', t.slice(0, 200)); await pulsar(page, /^\s*no\s*$/i); }
        else {
            // Cualquier otro mensaje al abrir el formulario es un error de la póliza: se guarda y se pasa al siguiente caso
            const nro = (globalThis as { nroActual?: string }).nroActual ?? 'caso';
            await page.screenshot({ path: `${OUT}/${nro}-error-apertura.png`, fullPage: true }).catch(() => undefined);
            await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
            throw new Error(`La aplicación respondió al abrir la renovación: ${t.slice(0, 250)}`);
        }
        await page.waitForTimeout(800);
    }
    await sinCarga(page);
}

/** Datos Brokers → Oficina de producción (obligatoria en renovación): se elige LIMA (pólizas de Lima). */
async function elegirOficina(page: Page, nro: string) {
    const oficina = process.env.OFICINA ?? 'LIMA';
    const ng = page.locator('ng-select[placeholder="Seleccionar Oficina"]').first();
    if (!(await ng.count())) return;
    for (let i = 1; i <= 3; i++) {
        await ng.locator('.ng-select-container').click().catch(() => undefined);
        await ng.locator('input').first().fill(oficina).catch(() => undefined);
        const op = page.locator('ng-dropdown-panel .ng-option').filter({ hasText: new RegExp(`^\\s*${oficina}\\s*$`, 'i') }).first();
        if (await op.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) await op.click();
        await page.waitForTimeout(500);
        const valor = (await ng.locator('.ng-value-label').first().innerText().catch(() => '')).trim();
        if (valor.toUpperCase() === oficina) { log(nro, `oficina de producción: ${valor}`); return; }
    }
    throw new Error(`No se pudo elegir la oficina de producción ${oficina}`);
}

async function cargarYValidarTrama(page: Page, nro: string) {
    await page.locator('input[type=file]').first().setInputFiles(TRAMA);
    await page.waitForTimeout(800);
    await pulsar(page, /^\s*(ok|aceptar)\s*$/i);
    await page.getByRole('button', { name: /^\s*validar\s*$/i }).click();
    await ventana(page).waitFor({ state: 'visible', timeout: 120_000 }).catch(() => undefined);
    const t = await textoVentana(page);
    if (/valid[oó] correctamente/i.test(t)) { await page.screenshot({ path: `${OUT}/${nro}-trama-validada.png` }).catch(() => undefined); await pulsar(page, /^\s*(ok|aceptar)\s*$/i); await sinCarga(page); return 1; }
    // Error en la trama: se guarda el mensaje, una captura y el archivo de errores, y se sigue con el siguiente caso
    await page.screenshot({ path: `${OUT}/${nro}-error-trama.png`, fullPage: true }).catch(() => undefined);
    let archivo = '';
    const descargar = ventana(page).getByText(/descargar errores/i).last();
    if (await descargar.isVisible().catch(() => false)) {
        const d = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), descargar.click()]).then(([dl]) => dl).catch(() => null);
        if (d) { archivo = `${OUT}/${nro}-errores.xlsx`; await d.saveAs(archivo); }
    }
    let detalle = '';
    if (archivo) {
        try {
            const filas = leerXlsx(archivo);
            const iEnc = filas.findIndex(f => f.some(c => /descripci[oó]n del error/i.test(c)));
            const col = iEnc >= 0 ? filas[iEnc].findIndex(c => /descripci[oó]n del error/i.test(c)) : -1;
            detalle = col < 0 ? '' : [...new Set(filas.slice(iEnc + 1).map(f => (f[col] ?? '').trim()).filter(Boolean))].join(' | ').replace(/\s+/g, ' ');
        } catch { /* sin detalle */ }
    }
    log(nro, `error en la trama: ${t.slice(0, 150)}${detalle ? ` · detalle: ${detalle.slice(0, 300)}` : ''}${archivo ? ` · archivo: ${archivo}` : ''}`);
    await page.keyboard.press('Escape').catch(() => undefined);
    await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
    throw new Error(`La trama no validó: ${detalle || t.slice(0, 200)}`);
}

async function procesar(page: Page, nro: string): Promise<string> {
    await page.getByRole('button', { name: /^\s*procesar\s*$/i }).click();
    let pagoElegido = false;
    let reprocesos = 0;
    for (let v = 1; v <= 12; v++) {
        // Tras Generar la app puede tardar (pago o constancia). Si la carga termina y la pantalla se queda parada sin mensaje
        // (con PROCESAR disponible), se vuelve a pulsar PROCESAR (máx. 3 veces) y se sigue el mismo flujo
        let hayVentana = false;
        let quieto = 0;
        let cargandoSeg = 0;
        for (const fin = Date.now() + 240_000; Date.now() < fin;) {
            if (await ventana(page).isVisible().catch(() => false)) { hayVentana = true; break; }
            const cargando = await page.locator('div.loadingScreen').first().isVisible().catch(() => false);
            quieto = cargando ? 0 : quieto + 1;
            cargandoSeg = cargando ? cargandoSeg + 2 : 0;
            // La plataforma no puede quedarse cargando tanto: a los 60 s seguidos se actualiza la página y se reintenta el caso
            if (cargandoSeg >= 60) {
                log(nro, 'la página lleva 60 s cargando; se actualiza la página');
                await page.screenshot({ path: `${OUT}/${nro}-cargando.png` }).catch(() => undefined);
                await page.reload().catch(() => undefined);
                throw new Error('La plataforma se quedó cargando más de 60 s tras PROCESAR/Generar; se actualizó la página');
            }
            const procesarBtn = page.getByRole('button', { name: /^\s*procesar\s*$/i }).filter({ visible: true }).first();
            if (quieto >= 8 && reprocesos < 3 && (await procesarBtn.isEnabled().catch(() => false))) {
                reprocesos++;
                log(nro, `la pantalla se quedó parada sin mensaje; se pulsa PROCESAR de nuevo (${reprocesos})`);
                await procesarBtn.click().catch(() => undefined);
                pagoElegido = false;
                quieto = 0;
            }
            await page.waitForTimeout(2_000);
        }
        if (!hayVentana) break;
        const t = await textoVentana(page);
        log(nro, `mensaje ${v}: ${t.slice(0, 160)}`);
        const constancia = /constancia\s*N[°º]?\s*(\d+)/i.exec(t)?.[1] ?? /N[°º]\s*(\d{5,})/i.exec(t)?.[1];
        if (constancia && /realizado|generado|renovad|registrad/i.test(t)) { await page.screenshot({ path: `${OUT}/${nro}-resultado.png`, fullPage: true }); await pulsar(page, /^\s*(ok|aceptar)\s*$/i); return constancia; }
        // "Código de proceso ya fue ejecutado": la inclusión ya se realizó → se sigue con la siguiente póliza
        if (/ya fue ejecutado/i.test(t)) {
            await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
            return 'SIN-CONSTANCIA (la app respondió "Código de proceso ya fue ejecutado"; la transacción quedó realizada)';
        }
        // "Hubo un error con el servidor": error de plataforma → OK y se vuelve a pulsar PROCESAR (máx. 3)
        if (/error con el servidor|error interno/i.test(t) && reprocesos < 3) {
            await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
            await sinCarga(page, 60_000);
            reprocesos++;
            log(nro, `error del servidor (plataforma); se pulsa PROCESAR de nuevo (${reprocesos})`);
            await page.getByRole('button', { name: /^\s*procesar\s*$/i }).filter({ visible: true }).first().click().catch(() => undefined);
            pagoElegido = false;
            continue;
        }
        if (/error|no se pudo|no es posible/i.test(t) && !/informaci[oó]n del pago/i.test(t)) { await page.screenshot({ path: `${OUT}/${nro}-error.png`, fullPage: true }); await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i); throw new Error(`La aplicación respondió: ${t}`); }
        if (!pagoElegido && /opciones de pago|informaci[oó]n del pago/i.test(t)) {
            const v2 = ventana(page);
            const cred = v2.locator('a[title*="Cr" i], img[alt*="Cr" i], a[title*="Directo" i], img[alt*="Directa" i]').first();
            if (await cred.count()) await cred.click(); else await v2.getByText(/^\s*cr[eé]dito\s*$/i).first().click();
            pagoElegido = true;
            await page.waitForTimeout(1_500);
        }
        const pulsado = await boton(page, /^\s*(generar|s[ií]|aceptar|continuar|confirmar|ok)\s*$/i).innerText().catch(() => '');
        if (!(await pulsar(page, /^\s*(generar|s[ií]|aceptar|continuar|confirmar|ok)\s*$/i))) break;
        log(nro, `pulsado: ${pulsado.trim()}`);
        await page.waitForTimeout(3_000);
        await page.screenshot({ path: `${OUT}/${nro}-tras-${v}-${pulsado.trim() || 'boton'}.png` }).catch(() => undefined);
    }
    await page.screenshot({ path: `${OUT}/${nro}-sin-constancia.png`, fullPage: true });
    throw new Error('No apareció el mensaje "Se ha realizado la inclusión con constancia"');
}

test('Renovación SCTR en lote (Crédito)', async ({ page }, testInfo) => {
    test.setTimeout(4 * 60 * 60_000);
    consola.iniciar();
    const resultados: Record<string, unknown> = fs.existsSync(RESULTADOS) ? JSON.parse(fs.readFileSync(RESULTADOS, 'utf8')) : {};
    const pendientes = casosPendientes(casos, resultados, consola);
    try {
        await login(page);
        // Avisos que pueden salir en cualquier momento (incluso tarde): Estado de Cuenta → Cancelar; modificación de datos → No
        await page.addLocatorHandler(page.locator('.swal2-popup, [role=dialog]').filter({ visible: true }).filter({ hasText: /estado de cuenta/i }), async v => {
            await v.getByRole('button', { name: /^\s*cancelar\s*$/i }).click({ timeout: 5_000 }).catch(() => undefined);
        }, { noWaitAfter: true });
        await page.addLocatorHandler(page.locator('.swal2-popup, [role=dialog]').filter({ visible: true }).filter({ hasText: /modificaci[oó]n de datos/i }), async v => {
            await v.getByRole('button', { name: /^\s*no\s*$/i }).click({ timeout: 5_000 }).catch(() => undefined);
        }, { noWaitAfter: true });
        for (const c of pendientes) {
            const t0 = Date.now();
            consola.iniciaCaso(c.nro, `póliza ${c.poliza}`);
            (globalThis as { nroActual?: string }).nroActual = c.nro;
            let res: Record<string, unknown> = {};
            for (let intento = 1; intento <= 2; intento++) {
                try {
                    await abrirInclusion(page, c.poliza);
                    await elegirOficina(page, c.nro);
                    if (process.env.SOLO_OFICINAS) {
                        const celda = page.getByText(/seleccionar oficina/i).first();
                        const html = await celda.evaluate(e => (e.closest('td') ?? e.parentElement!.parentElement!).outerHTML).catch(() => '');
                        console.log('HTML-OFICINA', html.slice(0, 1500));
                        const ng = page.locator('ng-select[placeholder="Seleccionar Oficina"]').first();
                        await ng.locator('.ng-select-container').click().catch(() => undefined);
                        await page.waitForTimeout(1_500);
                        const opciones = await page.locator('ng-dropdown-panel .ng-option').allInnerTexts();
                        console.log('OPCIONES-OFICINA', JSON.stringify(opciones.map(o => o.trim()).filter(Boolean)));
                        const sel = await page.locator('select').evaluateAll(ss => ss.map(s => ({ name: s.getAttribute('name'), fc: s.getAttribute('formcontrolname'), ops: [...(s as HTMLSelectElement).options].map(o => o.text.trim()) })));
                        console.log('SELECTS', JSON.stringify(sel).slice(0, 3000));
                        await page.screenshot({ path: `${OUT}/${c.nro}-oficinas.png`, fullPage: true });
                        return;
                    }
                    const iv = await cargarYValidarTrama(page, c.nro);
                    const constancia = await procesar(page, c.nro);
                    res = { resultado: 'Éxito', constancia, poliza: c.poliza, intentosTrama: iv };
                    break;
                } catch (e) {
                    const msg = (e as Error).message.split('\n')[0];
                    res = { resultado: 'Fallo', detalle: msg, poliza: c.poliza };
                    await page.screenshot({ path: `${OUT}/${c.nro}-fallo-${intento}.png`, fullPage: true }).catch(() => undefined);
                    // La trama que no valida no se reintenta otra vez (ya se recargó 5 veces); un error de pantalla sí
                    if (/no valid[oó]|La aplicación respondió/.test(msg) || intento === 2) break;
                    log(c.nro, `fallo (${msg.slice(0, 120)}); se reintenta el caso`);
                    await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar)\s*$/i);
                }
            }
            resultados[c.nro] = { ...res, segundos: Math.round((Date.now() - t0) / 1000), hora: hora(), inicio: new Date(t0).toISOString(), fin: new Date().toISOString() };
            fs.writeFileSync(RESULTADOS, JSON.stringify(resultados, null, 1));
            consola.caso(c.nro, res.resultado === 'Éxito' ? 'PASS' : 'FAIL', Date.now() - t0,
                res.constancia ? `constancia ${res.constancia}` : String(res.detalle ?? (res.resultado === 'Éxito' ? 'sin constancia' : '')));
        }
    } finally {
        // Reporte HTML/PDF del proceso (lote + validaciones), una fila por caso con sus capturas (también si la ejecución se corta)
        await adjuntarReporteProceso(testInfo, 'renovacion');
        consola.total();
    }
});
