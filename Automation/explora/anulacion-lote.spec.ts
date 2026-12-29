import { test, Page, Locator } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { SctrLoginPage } from '../tests/pages/sctr-login.page';
import { credencialesDeUsuario } from '../tests/support/sctr-general/usuarios';
import { leerCasosProceso, borrarPolizaAnulada, HOJA_ANULACION } from '../tests/support/data/sctr-procesos.excel';
import { ConsolaEjecucion, casosPendientes } from '../tests/support/consola';
import { adjuntarReporteProceso } from '../tests/support/reporte-proceso';

/**
 * Anulación SCTR (hoja "Anulación" de SCTR-General.xlsx). ¡ANULAR UNA PÓLIZA ES DEFINITIVO!
 *
 *  - `npm run sctr:anulacion` ANULA DE VERDAD los casos funcionales (AN-001…AN-006): tipo TOTAL o PRORRATA según el nombre del caso,
 *    motivo "Anulación por error", PROCESAR. Al anular con éxito se borra la póliza de la hoja (con respaldo en reports/respaldos).
 *  - Casos de validación ("Tipo de prueba" = Validación: AN-007 días que superan el límite, AN-008 perfil externo): buscan la póliza,
 *    pulsan ANULAR y comprueban que la app muestre el mensaje de límite. NUNCA pulsan PROCESAR; si en vez del mensaje se abre el
 *    formulario, el caso falla y se cancela. Su póliza no se borra de la hoja (Grilla: "No se borra, se reutiliza").
 *  - Antes de pulsar PROCESAR se comprueba que el formulario muestre la póliza del caso; si no coincide, no se anula.
 *  - Un caso ya anulado con éxito no se repite (resultados.json; además su póliza ya no está en la hoja).
 *  - Para probar sin anular: SCTR_ANULACION_SIMULAR=1 (completa el formulario y pulsa CANCELAR). Para elegir casos: CASOS=AN-001,AN-003.
 *  - Correr siempre DESPUÉS de Inclusión, Exclusión, Neteo y Renovación: esas pólizas se usan allí y una póliza anulada ya no sirve.
 *
 * Usuario: "Externo" si el nombre del caso dice "perfil externo"; si no, Comercial.
 */
const OUT = path.resolve(__dirname, '../reports/procesos/anulacion-lote');
const RESULTADOS = `${OUT}/resultados.json`;
const REAL = process.env.SCTR_ANULACION_SIMULAR !== '1';
// Mensaje esperado en los casos de validación: "La póliza supera los X días / las 48 horas permitidas, no se puede realizar la anulación"
const MENSAJE_LIMITE = /supera.*(d[ií]as|horas).*permitid|no se puede realizar la anulaci[oó]n/i;
const MOTIVO = /^\s*Anulaci[oó]n por error\s*$/i;
const COMENTARIO = 'Anulación por error - prueba automatizada QA';
fs.mkdirSync(OUT, { recursive: true });

type Tipo = 'total' | 'prorrata';
const tipoDe = (nombre: string): Tipo | undefined => (/\bPRORRATA\b/i.test(nombre) ? 'prorrata' : /\bTOTAL\b/i.test(nombre) ? 'total' : undefined);
const esValidacion = (tipoPrueba: string) => /valid/i.test(tipoPrueba);
const usuarioDe = (nombre: string) => (/perfil externo/i.test(nombre) ? 'Externo' : 'Comercial');

const casos = leerCasosProceso(HOJA_ANULACION)
    .filter((c) => /^\s*anulaci/i.test(c.nombre) && c.poliza)
    .filter((c) => !process.env.CASOS || process.env.CASOS.split(',').includes(c.nro))
    // Primero los del usuario Comercial y al final el Externo (un solo cambio de sesión)
    .sort((a, b) => Number(usuarioDe(a.nombre) === 'Externo') - Number(usuarioDe(b.nombre) === 'Externo'));

const hora = () => new Date().toTimeString().slice(0, 8);
const consola = new ConsolaEjecucion(REAL ? 'ANULACIÓN' : 'ANULACIÓN (simulación)');
const log = (nro: string, m: string) => consola.detalle(nro, m);

function ventana(page: Page): Locator { return page.locator('[role=dialog], .swal2-popup, .modal.show').filter({ visible: true }).last(); }
async function textoVentana(page: Page) { const v = ventana(page); return (await v.isVisible().catch(() => false)) ? (await v.innerText().catch(() => '')).replace(/\s+/g, ' ').trim() : ''; }
function boton(page: Page, re: RegExp) { return page.locator('[role=dialog] button, .swal2-popup button, .modal.show button').filter({ hasText: re }).filter({ visible: true }).first(); }
async function pulsar(page: Page, re: RegExp) { const b = boton(page, re); if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 5_000 }).catch(() => undefined); return true; } return false; }
async function sinCarga(page: Page, ms = 120_000) { await page.locator('div.loadingScreen').first().waitFor({ state: 'hidden', timeout: ms }).catch(() => undefined); }
const captura = (page: Page, nro: string, nombre: string) => page.screenshot({ path: `${OUT}/${nro}-${nombre}.png`, fullPage: true }).catch(() => undefined);

async function login(page: Page, usuario: string) {
    const lp = new SctrLoginPage(page);
    const c = credencialesDeUsuario(usuario);
    for (let i = 1; i <= 3; i++) {
        await lp.abrir(); await lp.ingresarCredenciales(c.usuario, c.contrasena);
        if ((await lp.esperarResultado(i < 3 ? 25_000 : 60_000).catch(() => 'x')) === 'ok') { await sinCarga(page, 30_000); return; }
    }
    throw new Error(`No se pudo iniciar sesión con el usuario ${usuario}`);
}

/** Cambio de usuario: se limpia la sesión del navegador y se entra de nuevo. */
async function cambiarUsuario(page: Page, usuario: string) {
    await page.context().clearCookies();
    await page.goto('about:blank').catch(() => undefined);
    await page.context().clearCookies();
    await login(page, usuario);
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

async function irAConsulta(page: Page, usuario: string) {
    await page.keyboard.press('Escape').catch(() => undefined);
    for (let i = 0; i < 3 && (await ventana(page).isVisible().catch(() => false)); i++) { await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar)\s*$/i); await page.waitForTimeout(500); }
    for (let intento = 1; intento <= 3; intento++) {
        try {
            const menu = await page.getByRole('listitem').getByRole('button', { name: 'SCTR', exact: true }).first().waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false);
            if (!menu) { log('-', 'página en blanco o sin menú: se vuelve a entrar'); await login(page, usuario); }
            await irPorMenu(page);
            await sinCarga(page);
            return;
        } catch (e) {
            log('-', `no se pudo abrir Consulta de Transacciones (${(e as Error).message.split('\n')[0].slice(0, 100)}); se vuelve a entrar`);
            await login(page, usuario);
        }
    }
    throw new Error('No se pudo abrir Consulta de Transacciones SCTR');
}

/** Consulta la póliza, la selecciona y pulsa ANULAR (solo abre el formulario; no anula nada). */
async function abrirAnulacion(page: Page, nro: string, poliza: string, usuario: string) {
    await irAConsulta(page, usuario);
    await page.locator('input[type=text]').filter({ visible: true }).first().fill(poliza);
    await page.getByRole('button', { name: /^\s*buscar\s*$/i }).filter({ visible: true }).first().click();
    await sinCarga(page, 60_000);
    const radio = page.locator('input[type=radio][name="policy"]').filter({ visible: true }).first();
    // La consulta devuelve la póliza o un aviso ("No hay registros"): se espera lo que salga primero
    for (const fin = Date.now() + 60_000; Date.now() < fin && !(await radio.isVisible().catch(() => false));) {
        const t = await textoVentana(page);
        if (t) { await captura(page, nro, 'busqueda'); await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i); throw new Error(`La consulta no devolvió la póliza ${poliza}: ${t.replace(/\s*OK\s*$/i, '').slice(0, 150)}`); }
        await page.waitForTimeout(500);
    }
    await radio.waitFor({ state: 'visible', timeout: 5_000 });
    // Se debe anular la póliza con estado VIGENTE: si hay varias filas se elige la vigente; si la única no está vigente, no se sigue
    const filas = page.locator('tr').filter({ has: page.locator('input[type=radio][name="policy"]') });
    const vigente = filas.filter({ hasText: /vigente/i }).first().locator('input[type=radio][name="policy"]');
    const elegida = (await vigente.count()) ? vigente : radio;
    const textoFila = (await elegida.locator('xpath=ancestor::tr[1]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    if (!/vigente/i.test(textoFila) && /anulad|inactiv|cancelad|vencid/i.test(textoFila)) { await captura(page, nro, 'busqueda'); throw new Error(`La póliza ${poliza} no está vigente (${textoFila.slice(0, 120)}); NO se anula`); }
    await elegida.check({ force: true }).catch(() => elegida.click({ force: true }));
    await captura(page, nro, 'busqueda');
    await page.locator('label').filter({ hasText: /^\s*anular\s*$/i }).filter({ visible: true }).first().click();
    // Tras ANULAR: o navega al formulario (…/transaccion/cancel) o la plataforma responde con un mensaje (p. ej. factura en proceso de envío a SUNAT)
    for (const fin = Date.now() + 60_000; Date.now() < fin && /consulta-polizas/.test(page.url());) {
        const t = await textoVentana(page);
        if (t) {
            await captura(page, nro, 'error-apertura');
            await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
            throw new Error(`La aplicación respondió al pulsar ANULAR: ${t.slice(0, 250)}`);
        }
        await page.waitForTimeout(500);
    }
    await page.waitForURL((u) => !/consulta-polizas/.test(u.toString()), { timeout: 5_000 });
    log(nro, `URL ${page.url()}`);
    // El formulario tarda en cargar (campos de póliza y tipo de devolución). Cualquier mensaje al abrir es un aviso de la póliza.
    const chkTotal = page.locator('input[name=chkTotal]');
    for (const fin = Date.now() + 120_000; Date.now() < fin;) {
        const t = await textoVentana(page);
        if (t) {
            if (/estado de cuenta/i.test(t)) { await pulsar(page, /^\s*cancelar\s*$/i); }
            else { await captura(page, nro, 'error-apertura'); await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i); throw new Error(`La aplicación respondió al abrir la anulación: ${t.slice(0, 250)}`); }
        }
        if ((await chkTotal.count()) && !(await page.locator('div.loadingScreen').first().isVisible().catch(() => false))) break;
        await page.waitForTimeout(700);
    }
    await sinCarga(page);
    await chkTotal.waitFor({ state: 'attached', timeout: 30_000 });
}

/** Salvaguarda: el formulario debe mostrar la póliza del caso (Salud o Pensión) antes de poder anular. */
async function confirmarPoliza(page: Page, poliza: string) {
    let vistos = '';
    for (const fin = Date.now() + 30_000; Date.now() < fin;) {
        vistos = (await page.locator('input[name=nroSalud], input[name=nroPension]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value.trim()))).filter(Boolean).join(' / ');
        if (vistos.split(' / ').includes(poliza)) return;
        await page.waitForTimeout(500);
    }
    throw new Error(`El formulario muestra la(s) póliza(s) ${vistos || '(vacío)'} y no la del caso (${poliza}); NO se anula`);
}

async function elegirTipo(page: Page, tipo: Tipo) {
    const chk = page.locator(tipo === 'total' ? 'input[name=chkTotal]' : 'input[name=chkProrrata]');
    const etiqueta = page.locator('label').filter({ hasText: tipo === 'total' ? /^\s*total\s*$/i : /^\s*prorrata\s*$/i }).filter({ visible: true }).first();
    // Checkbox personalizado: se pulsa la etiqueta visible y se comprueba el estado; solo se repite si no quedó marcado (sin alternar dos veces)
    for (let i = 0; i < 3 && !(await chk.isChecked().catch(() => false)); i++) {
        await etiqueta.click({ timeout: 10_000 }).catch(() => undefined);
        await page.waitForTimeout(1_500);
        await sinCarga(page, 30_000);
    }
    if (!(await chk.isChecked().catch(() => false))) throw new Error(`No se pudo marcar el tipo de devolución ${tipo.toUpperCase()}`);
}

async function elegirMotivo(page: Page) {
    await page.getByText(/^\s*seleccionar\s*$/i).filter({ visible: true }).last().click({ force: true });
    const opcion = page.locator('.ng-option, [role=option], li').filter({ hasText: MOTIVO }).filter({ visible: true }).first();
    await opcion.waitFor({ state: 'visible', timeout: 15_000 });
    await opcion.click();
    await page.waitForTimeout(800);
    const elegido = (await page.locator('.ng-value-label').filter({ visible: true }).allInnerTexts().catch(() => [])).join(' | ');
    if (!MOTIVO.test(elegido.split(' | ').pop() ?? '')) throw new Error(`No quedó seleccionado el motivo "Anulación por error" (se ve: ${elegido || 'nada'})`);
}

/** Completa el formulario. Devuelve lo que quedó marcado para el reporte. */
async function completarFormulario(page: Page, nro: string, poliza: string, tipo: Tipo) {
    await confirmarPoliza(page, poliza);
    await elegirTipo(page, tipo);
    await elegirMotivo(page);
    await page.locator('textarea[name=comentario]').fill(COMENTARIO);
    await captura(page, nro, 'formulario');
}

/** SIMULACIÓN: se sale sin anular. */
async function cancelar(page: Page) {
    await page.getByRole('button', { name: /^\s*cancelar\s*$/i }).filter({ visible: true }).first().click();
    await page.waitForTimeout(1_500);
    // Si la app pide confirmar la cancelación se acepta (cancelar la pantalla no anula la póliza)
    await pulsar(page, /^\s*(s[ií]|aceptar|ok|confirmar)\s*$/i);
    await sinCarga(page, 30_000);
}

const EXITO = /se ha realizado la anulaci[oó]n correctamente|anulaci[oó]n.{0,40}correctamente|se (ha )?anul[oó] correctamente/i;
// Ventana de confirmación (paso 8): "¿Deseas hacer la anulación de la póliza?" con botones Generar / Cancelar. NO es el éxito.
const CONFIRMACION = /deseas hacer la anulaci[oó]n|desea.*anular|¿\s*deseas/i;

/** MODO REAL: pulsa PROCESAR (irreversible) y atiende las ventanas hasta ver el mensaje de éxito. Devuelve el mensaje final. */
async function procesar(page: Page, nro: string): Promise<string> {
    await captura(page, nro, 'antes-de-procesar');
    await page.getByRole('button', { name: /^\s*procesar\s*$/i }).filter({ visible: true }).first().click();
    let reprocesos = 0;
    for (let v = 1; v <= 10; v++) {
        let hayVentana = false;
        for (const fin = Date.now() + 180_000; Date.now() < fin;) {
            if (await ventana(page).isVisible().catch(() => false)) { hayVentana = true; break; }
            await page.waitForTimeout(2_000);
        }
        if (!hayVentana) break;
        const t = await textoVentana(page);
        log(nro, `mensaje ${v}: ${t.slice(0, 200)}`);
        await captura(page, nro, `mensaje-${v}`);
        // Paso 8: "¿Deseas hacer la anulación de la póliza?" → botón Generar (aquí se anula de verdad). Nunca Cancelar.
        if (CONFIRMACION.test(t)) {
            await captura(page, nro, 'confirmacion');
            if (!(await pulsar(page, /^\s*generar\s*$/i))) throw new Error('Apareció la confirmación de anulación pero no el botón Generar');
            log(nro, 'confirmación aceptada con Generar');
            await page.waitForTimeout(2_000);
            continue;
        }
        if (EXITO.test(t) && !/error|no se pudo|no es posible/i.test(t)) {
            await captura(page, nro, 'resultado');
            await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
            return t.replace(/\s*OK\s*$/i, '').slice(0, 300);
        }
        // Error del servidor: OK y se vuelve a pulsar PROCESAR (máx. 2). Si la anulación ya se hubiera hecho, la app lo dirá.
        if (/error con el servidor|error interno/i.test(t) && reprocesos < 2) {
            await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
            await sinCarga(page, 60_000);
            reprocesos++;
            log(nro, `error del servidor; se pulsa PROCESAR de nuevo (${reprocesos})`);
            await page.getByRole('button', { name: /^\s*procesar\s*$/i }).filter({ visible: true }).first().click().catch(() => undefined);
            continue;
        }
        if (/error|no se pudo|no es posible|no cuenta con|no est[aá] permitid|no se puede/i.test(t)) {
            await captura(page, nro, 'error');
            await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
            throw new Error(`La aplicación respondió: ${t.slice(0, 250)}`);
        }
        // Confirmaciones intermedias ("¿Está seguro de anular…?"): se acepta, porque el caso ya está decidido y verificado
        // "¿Deseas hacer la anulación de la póliza?": se confirma (Sí / Aceptar / Anular…); nunca Cancelar / No
        if (!(await pulsar(page, /^\s*(s[ií]\b.*|aceptar|continuar|confirmar|anular|procesar|ok|deseo.*)\s*$/i))) break;
        await page.waitForTimeout(2_000);
    }
    await captura(page, nro, 'sin-confirmacion');
    throw new Error('No apareció un mensaje de anulación realizada; revisar en Consulta de Transacciones si la póliza quedó anulada');
}

/**
 * Caso de validación: busca la póliza, pulsa ANULAR y devuelve el mensaje que muestra la app. Si en vez del mensaje se abre el
 * formulario de anulación, se cancela SIN anular y se informa como fallo (no se mostró la validación).
 */
async function validarMensajeLimite(page: Page, nro: string, poliza: string, usuario: string): Promise<string> {
    try {
        await abrirAnulacion(page, nro, poliza, usuario);
    } catch (e) {
        const m = (e as Error).message;
        const mensaje = /respondió al pulsar ANULAR: (.*)$/.exec(m)?.[1]?.replace(/^[!×\s]*Informaci[oó]n\s*[×]?\s*/i, '').replace(/\s*OK\s*$/i, '').trim();
        if (!mensaje) throw e;
        await captura(page, nro, 'validacion');
        if (!MENSAJE_LIMITE.test(mensaje)) throw new Error(`Se mostró otro mensaje (no el del límite): ${mensaje.slice(0, 200)}`);
        return mensaje;
    }
    // Se abrió el formulario: la validación no se mostró. Se sale sin anular.
    await captura(page, nro, 'formulario');
    await cancelar(page);
    throw new Error('No se mostró el mensaje de límite: se abrió el formulario de anulación (se canceló, la póliza NO se anuló)');
}

test(REAL ? 'Anulación SCTR en lote (anula de verdad)' : 'Anulación SCTR en lote (simulación, no anula)', async ({ page }, testInfo) => {
    test.setTimeout(2 * 60 * 60_000);
    consola.iniciar();
    const resultados: Record<string, Record<string, unknown>> = fs.existsSync(RESULTADOS) ? JSON.parse(fs.readFileSync(RESULTADOS, 'utf8')) : {};
    // En simulación un "Éxito" previo (anulación real) tampoco se repite: se compara con lo guardado igual que en modo real
    const pendientes = casosPendientes(casos, resultados, consola);
    const repetidas = pendientes.filter((c, i) => pendientes.findIndex((o) => o.poliza === c.poliza) !== i).map((c) => c.nro);
    if (repetidas.length) throw new Error(`Hay pólizas repetidas en la hoja Anulación (${repetidas.join(', ')}): una póliza solo se anula una vez`);
    const aAnular = pendientes.filter((c) => !esValidacion(c.tipoPrueba));
    if (REAL) console.log(`\n\x1b[31m⚠ ANULACIÓN REAL (definitiva) de: ${aAnular.map((c) => `${c.nro}=${c.poliza}`).join(', ') || '(ninguna)'}\x1b[0m\n`);
    let usuarioActual = '';
    try {
        for (const c of pendientes) {
            const t0 = Date.now();
            const usuario = usuarioDe(c.nombre);
            const validacion = esValidacion(c.tipoPrueba);
            const tipo = tipoDe(c.nombre);
            consola.iniciaCaso(c.nro, `póliza ${c.poliza}${validacion ? ' · VALIDACIÓN (no anula)' : tipo ? ` · ${tipo.toUpperCase()}` : ''} · ${usuario}`);
            let res: Record<string, unknown>;
            try {
                if (usuario !== usuarioActual) { if (usuarioActual) await cambiarUsuario(page, usuario); else await login(page, usuario); usuarioActual = usuario; }
                if (validacion) {
                    const mensaje = await validarMensajeLimite(page, c.nro, c.poliza, usuario);
                    res = { resultado: 'Validación', mensaje, poliza: c.poliza };
                } else {
                    if (!tipo) throw new Error('El nombre del caso no indica TOTAL ni PRORRATA: no se sabe qué tipo de devolución elegir; NO se anula');
                    // Abrir y completar el formulario (antes de PROCESAR) no modifica nada: si la plataforma falla o va lenta se reintenta (máx. 2 intentos).
                    // Un aviso real de la póliza (p. ej. factura en proceso de envío a SUNAT) no se reintenta.
                    for (let intento = 1; ; intento++) {
                        try { await abrirAnulacion(page, c.nro, c.poliza, usuario); await completarFormulario(page, c.nro, c.poliza, tipo); break; }
                        catch (e) {
                            const m = (e as Error).message;
                            // "Factura en proceso de envío a SUNAT… intente de nuevo en unos minutos": es temporal → se espera 1 min y se reintenta (hasta 4 veces)
                            const sunat = /SUNAT|intente de nuevo/i.test(m);
                            if (intento >= (sunat ? 4 : 2) || (!sunat && /respondió al (pulsar|abrir)/.test(m))) throw e;
                            log(c.nro, `no se pudo abrir (${m.split('\n')[0].slice(0, 120)}); se reintenta${sunat ? ' en 1 minuto' : ''}`);
                            await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar)\s*$/i);
                            if (sunat) await page.waitForTimeout(60_000);
                        }
                    }
                    if (REAL) {
                        const mensaje = await procesar(page, c.nro);
                        res = { resultado: 'Éxito', constancia: '', mensaje, poliza: c.poliza, tipo };
                        // Póliza anulada: se borra de la hoja (con respaldo). Si el Excel está abierto y no se puede escribir, se avisa.
                        try { res.respaldoExcel = borrarPolizaAnulada(c.nro); }
                        catch (e) { log(c.nro, `ANULADA, pero no se pudo borrar la póliza del Excel (${(e as Error).message.slice(0, 120)}); bórrala a mano`); res.avisoExcel = 'anulada; póliza sin borrar del Excel'; }
                    } else {
                        await cancelar(page);
                        res = { resultado: 'Simulado', detalle: 'Formulario completado (tipo y motivo "Anulación por error"); se canceló sin anular', poliza: c.poliza, tipo };
                    }
                }
            } catch (e) {
                const msg = (e as Error).message.split('\n')[0];
                res = { resultado: 'Fallo', detalle: msg, poliza: c.poliza, tipo };
                await captura(page, c.nro, 'fallo');
                // Se deja la pantalla limpia para el siguiente caso (sin pulsar nada que anule)
                await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar)\s*$/i);
            }
            resultados[c.nro] = { ...res, segundos: Math.round((Date.now() - t0) / 1000), hora: hora(), inicio: new Date(t0).toISOString(), fin: new Date().toISOString() };
            // Una simulación no pisa el resultado de una anulación real ya guardada (no ocurre: los Éxito se omiten arriba)
            fs.writeFileSync(RESULTADOS, JSON.stringify(resultados, null, 1));
            consola.caso(c.nro, res.resultado === 'Éxito' ? 'PASS' : res.resultado === 'Simulado' || res.resultado === 'Validación' ? 'VALIDACION' : 'FAIL', Date.now() - t0,
                String(res.mensaje ?? res.detalle ?? ''));
        }
    } finally {
        await adjuntarReporteProceso(testInfo, 'anulacion');
        consola.total();
    }
});
