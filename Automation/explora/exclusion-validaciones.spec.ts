import { test, Page, Locator } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { SctrLoginPage } from '../tests/pages/sctr-login.page';
import { credencialesDeUsuario } from '../tests/support/sctr-general/usuarios';
import { leerCasosProceso } from '../tests/support/data/sctr-procesos.excel';
import { ConsolaEjecucion } from '../tests/support/consola';
import { adjuntarReporteProceso } from '../tests/support/reporte-proceso';

/**
 * Validaciones de Exclusión SCTR (EXC-025 a EXC-031). Solo observa: nunca pulsa PROCESAR.
 *  - EXC-025: mensaje de situación del cliente al seleccionar la póliza / pulsar EXCLUIR.
 *  - EXC-026: trama con datos errados (TRAMA 1 - Excluir Errada) → mensaje de error y descarga del archivo de errores.
 *  - EXC-027..031: rango de fechas permitido en el campo DESDE según el tipo de renovación.
 */
const OUT = path.resolve(__dirname, '../reports/procesos/exclusion-validaciones');
const TRAMA_ERRADA = path.resolve(__dirname, '../tests/resources/upload/TRAMA 1 - Excluir Errada.xlsx'); // copia de TRAMA 1 - Excluir con pasaporte '93-39#5', correo inválido, sexo 'X' y sueldo -100
const RESULTADOS = `${OUT}/resultados.json`;
fs.mkdirSync(OUT, { recursive: true });

// Pólizas desde la hoja "Exclusión" de SCTR-General.xlsx (la emisión las copia ahí según la Grilla)
const POLIZA = new Map(leerCasosProceso('Exclusión').map((c) => [c.nro, c.poliza]));
const CASOS: Array<{ nro: string; poliza: string; tipo: 'situacion' | 'trama' | 'desde' }> = [
    { nro: 'EXC-025', poliza: POLIZA.get('EXC-025') ?? '', tipo: 'situacion' },
    { nro: 'EXC-026', poliza: POLIZA.get('EXC-026') ?? '', tipo: 'trama' },
    { nro: 'EXC-027', poliza: POLIZA.get('EXC-027') ?? '', tipo: 'desde' },
    { nro: 'EXC-028', poliza: POLIZA.get('EXC-028') ?? '', tipo: 'desde' },
    { nro: 'EXC-029', poliza: POLIZA.get('EXC-029') ?? '', tipo: 'desde' },
    { nro: 'EXC-030', poliza: POLIZA.get('EXC-030') ?? '', tipo: 'desde' },
    { nro: 'EXC-031', poliza: POLIZA.get('EXC-031') ?? '', tipo: 'desde' },
].filter(c => c.poliza && (!process.env.CASOS || process.env.CASOS.split(',').includes(c.nro))) as never;

const hora = () => new Date().toTimeString().slice(0, 8);
// Consola resumida: una línea de color por caso y el tiempo total; el detalle solo con SCTR_DETALLE=1
const consola = new ConsolaEjecucion('EXCLUSIÓN VALIDACIONES');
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

async function irAConsulta(page: Page) {
    await page.keyboard.press('Escape').catch(() => undefined);
    for (let i = 0; i < 3 && (await ventana(page).isVisible().catch(() => false)); i++) { await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar)\s*$/i); await page.waitForTimeout(500); }
    const op = (n: string) => page.getByRole('listitem').getByRole('button', { name: n, exact: true });
    for (let intento = 1; intento <= 3; intento++) {
        try {
            if (!(await op('SCTR').first().waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false))) await login(page);
            if (!(await op('Consulta de Transacciones SCTR').isVisible().catch(() => false))) {
                if (!(await op('Póliza').first().isVisible().catch(() => false))) await op('SCTR').first().click();
                await op('Póliza').first().click();
            }
            await op('Consulta de Transacciones SCTR').click();
            await page.waitForURL(/consulta-polizas/, { timeout: 60_000 });
            await sinCarga(page);
            return;
        } catch { await login(page); }
    }
    throw new Error('No se pudo abrir Consulta de Transacciones SCTR');
}

/** Busca la póliza, marca su fila y pulsa INCLUIR, registrando todos los mensajes que aparezcan hasta tener el formulario. */
async function abrirInclusion(page: Page, nro: string, poliza: string, mensajes: string[]) {
    await irAConsulta(page);
    await page.locator('input[type=text]').filter({ visible: true }).first().fill(poliza);
    await page.getByRole('button', { name: /^\s*buscar\s*$/i }).filter({ visible: true }).first().click();
    await sinCarga(page, 60_000);
    const radio = page.locator('input[type=radio][name="policy"]').filter({ visible: true }).first();
    await radio.waitFor({ state: 'visible', timeout: 60_000 });
    await page.screenshot({ path: `${OUT}/${nro}-busqueda.png`, fullPage: true });
    await radio.check({ force: true }).catch(() => radio.click({ force: true }));
    await page.waitForTimeout(1_500);
    const tras = await textoVentana(page);
    if (tras) { mensajes.push(`al seleccionar la fila: ${tras}`); await page.screenshot({ path: `${OUT}/${nro}-msg-seleccion.png` }); await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i); }
    await page.locator('label').filter({ hasText: /^\s*excluir\s*$/i }).filter({ visible: true }).first().click();
    // Hasta 3 min: mensajes antes/después de navegar al formulario
    let n = 0;
    const inicioExcluir = Date.now();
    let cargandoSeg = 0;
    let recargas = 0;
    for (const fin = Date.now() + 300_000; Date.now() < fin;) {
        // Si el formulario se queda cargando más de 60 s seguidos se actualiza la página (máx. 2 veces)
        const cargando = await page.locator('div.loadingScreen').first().isVisible().catch(() => false);
        cargandoSeg = cargando ? cargandoSeg + 1 : 0;
        if (cargandoSeg >= 60 && recargas < 2) {
            recargas++; cargandoSeg = 0;
            log(nro, `el formulario lleva 60 s cargando; se actualiza la página (${recargas})`);
            mensajes.push(`formulario cargando más de 60 s: se actualizó la página (${recargas})`);
            await page.reload().catch(() => undefined);
        }
        const t = await textoVentana(page);
        if (t) {
            n++;
            mensajes.push(`tras EXCLUIR (${n}): ${t}`);
            log(nro, `mensaje: ${t.slice(0, 200)}`);
            await page.screenshot({ path: `${OUT}/${nro}-msg-${n}.png` });
            if (/estado de cuenta/i.test(t)) { await pulsar(page, /^\s*cancelar\s*$/i); await page.waitForTimeout(800); await sinCarga(page); return true; }
            await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar|no)\s*$/i);
            await page.waitForTimeout(1_000);
            continue;
        }
        if (/transaccion\/(include|exclude)/.test(page.url()) && (n > 0 || (Date.now() - inicioExcluir > Number(process.env.ESPERA_AVISO_MS ?? 0) && cargandoSeg === 0 && (await page.locator('input[type=file]').count()) > 0 && (await page.waitForTimeout(3_000).then(() => true)) && !(await ventana(page).isVisible().catch(() => false)))) && !(await page.locator('div.loadingScreen').first().isVisible().catch(() => false))) { await sinCarga(page); return true; }
        await page.waitForTimeout(1_000);
    }
    return /transaccion\/(include|exclude)/.test(page.url());
}

/** Datos del campo DESDE: atributos del input y días habilitados en el calendario. */
async function revisarDesde(page: Page, nro: string) {
    const info = await page.evaluate(() => {
        const visibles = (el: Element) => !!(el as HTMLElement).offsetParent;
        const etiquetas = [...document.querySelectorAll('label, span, div, p, mat-label')].filter(e => visibles(e) && /^\s*(fecha\s*)?desde\s*:?\s*\*?\s*$/i.test(e.textContent || ''));
        const res: unknown[] = [];
        for (const et of etiquetas.slice(0, 4)) {
            let cont: Element | null = et; let input: HTMLInputElement | null = null;
            for (let i = 0; i < 5 && cont && !input; i++) { cont = cont.parentElement; input = cont?.querySelector('input') ?? null; }
            if (input) res.push({ etiqueta: et.textContent?.trim(), valor: input.value, attrs: Object.fromEntries([...input.attributes].map(a => [a.name, a.value])), contenedor: cont?.outerHTML.slice(0, 1500) });
        }
        const fechas = [...document.querySelectorAll('input')].filter(visibles).map(i => ({ valor: (i as HTMLInputElement).value, attrs: Object.fromEntries([...i.attributes].map(a => [a.name, a.value])) })).filter(i => /\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2}/.test(i.valor) || /date|fecha|desde|hasta/i.test(JSON.stringify(i.attrs)));
        return { desde: res, inputsFecha: fechas };
    });
    await page.screenshot({ path: `${OUT}/${nro}-formulario.png`, fullPage: true });
    // Abrir el calendario del DESDE y leer los días habilitados/deshabilitados
    let calendario: unknown = null;
    const desdeInput = page.locator('input').filter({ visible: true }).and(page.locator('[formcontrolname*="desde" i], [formcontrolname*="inicio" i], [name*="desde" i], [id*="desde" i], [placeholder*="desde" i]')).first();
    const objetivo = (await desdeInput.count()) ? desdeInput : page.getByText(/^\s*(fecha\s*)?desde\s*:?\s*\*?\s*$/i).first().locator('xpath=following::input[1]');
    if (await objetivo.count()) {
        const deshabilitado = await objetivo.isDisabled().catch(() => null);
        const soloLectura = await objetivo.getAttribute('readonly').catch(() => null);
        const toggle = objetivo.locator('xpath=following::*[self::button or self::mat-datepicker-toggle or contains(@class,"calendar") or contains(@class,"toggle")][1]');
        await objetivo.click({ timeout: 5_000 }).catch(() => undefined);
        await page.waitForTimeout(1_000);
        let cal = page.locator('ngb-datepicker, mat-calendar, bs-datepicker-container, .datepicker, .p-datepicker, .mat-datepicker-content, [role=grid]').filter({ visible: true }).first();
        if (!(await cal.isVisible().catch(() => false)) && (await toggle.count())) { await toggle.click({ timeout: 5_000 }).catch(() => undefined); await page.waitForTimeout(1_000); }
        cal = page.locator('ngb-datepicker, mat-calendar, bs-datepicker-container, .datepicker, .p-datepicker, .mat-datepicker-content, [role=grid]').filter({ visible: true }).first();
        if (await cal.isVisible().catch(() => false)) {
            await page.screenshot({ path: `${OUT}/${nro}-calendario.png` });
            const leerMes = () => cal.evaluate(el => {
                const titulo = (el.querySelector('.ngb-dp-month-name, .mat-calendar-period-button, .p-datepicker-title, .datepicker-switch, select, [aria-live]') as HTMLElement | null)?.innerText || '';
                const selects = [...el.querySelectorAll('select')].map(s => (s as HTMLSelectElement).selectedOptions[0]?.text).join(' ');
                const dias = [...el.querySelectorAll('[role=gridcell], .ngb-dp-day, td.day, .mat-calendar-body-cell, td span')]
                    .map(d => ({ t: (d as HTMLElement).innerText.trim(), aria: d.getAttribute('aria-label') || '', off: d.classList.contains('disabled') || d.getAttribute('aria-disabled') === 'true' || d.hasAttribute('disabled') || !!d.querySelector('.disabled,[disabled]') || /disabled|outside|hidden/.test(d.className) }))
                    .filter(d => /^\d{1,2}$/.test(d.t));
                return { titulo: `${titulo} ${selects}`.trim(), habilitados: dias.filter(d => !d.off).map(d => d.aria || d.t), deshabilitados: dias.filter(d => d.off).length };
            });
            const meses: unknown[] = [await leerMes()];
            // Mes anterior y siguiente, para ver el límite del rango
            for (const [dir, sel] of [['anterior', '[aria-label*="previous" i], [title*="previous" i], [aria-label*="anterior" i], .prev, .p-datepicker-prev, .mat-calendar-previous-button'], ['siguiente', '[aria-label*="next" i], [title*="next" i], [aria-label*="siguiente" i], .next, .p-datepicker-next, .mat-calendar-next-button']] as const) {
                const b = cal.locator(sel).first();
                if (await b.count()) {
                    await b.click({ timeout: 3_000 }).catch(() => undefined); await page.waitForTimeout(600);
                    meses.push({ dir, ...(await leerMes()) });
                    await page.screenshot({ path: `${OUT}/${nro}-calendario-${dir}.png` });
                    const back = cal.locator(dir === 'anterior' ? '[aria-label*="next" i], [title*="next" i], .next, .p-datepicker-next, .mat-calendar-next-button' : '[aria-label*="previous" i], [title*="previous" i], .prev, .p-datepicker-prev, .mat-calendar-previous-button').first();
                    await back.click({ timeout: 3_000 }).catch(() => undefined); await page.waitForTimeout(400);
                }
            }
            calendario = { deshabilitado, soloLectura, meses, html: (await cal.evaluate(e => e.outerHTML).catch(() => '')).slice(0, 3000) };
            await page.keyboard.press('Escape').catch(() => undefined);
        } else calendario = { deshabilitado, soloLectura, nota: 'no se abrió un calendario al pulsar el campo' };
    }
    return { ...info, calendario };
}

async function probarTramaErrada(page: Page, nro: string) {
    await page.locator('input[type=file][accept*="spreadsheet"]').first().setInputFiles(TRAMA_ERRADA);
    await page.waitForTimeout(800);
    const tCarga = await textoVentana(page);
    await pulsar(page, /^\s*(ok|aceptar)\s*$/i);
    await page.getByRole('button', { name: /^\s*validar\s*$/i }).click();
    await ventana(page).waitFor({ state: 'visible', timeout: 120_000 }).catch(() => undefined);
    const t = await textoVentana(page);
    await page.screenshot({ path: `${OUT}/${nro}-validacion.png`, fullPage: true });
    log(nro, `validación: ${t.slice(0, 300)}`);
    let archivo = '';
    const descargar = ventana(page).getByText(/descargar/i).last();
    if (await descargar.isVisible().catch(() => false)) {
        const d = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), descargar.click()]).then(([dl]) => dl).catch(() => null);
        if (d) { archivo = `${OUT}/${nro}-errores-${d.suggestedFilename()}`; await d.saveAs(archivo); log(nro, `archivo de errores descargado: ${archivo}`); }
    }
    await page.keyboard.press('Escape').catch(() => undefined);
    await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i);
    return { mensajeCarga: tCarga, mensajeValidacion: t, archivoErrores: archivo };
}

test('Validaciones de Exclusión SCTR (sin procesar)', async ({ page }, testInfo) => {
    test.setTimeout(90 * 60_000);
    consola.iniciar();
    const resultados: Record<string, unknown> = fs.existsSync(RESULTADOS) ? JSON.parse(fs.readFileSync(RESULTADOS, 'utf8')) : {};
    try {
        await login(page);
        for (const c of CASOS) {
            const t0 = Date.now();
            consola.iniciaCaso(c.nro, `póliza ${c.poliza}`);
            const mensajes: string[] = [];
            let res: Record<string, unknown> = {};
            try {
                const enFormulario = await abrirInclusion(page, c.nro, c.poliza, mensajes);
                res = { enFormulario, url: page.url() };
                if (enFormulario && c.tipo === 'trama') res.trama = await probarTramaErrada(page, c.nro);
                if (enFormulario && c.tipo !== 'situacion') res.desde = await revisarDesde(page, c.nro);
                if (enFormulario && c.tipo === 'situacion') await page.screenshot({ path: `${OUT}/${c.nro}-formulario.png`, fullPage: true });
            } catch (e) {
                res.error = (e as Error).message.split('\n')[0];
                await page.screenshot({ path: `${OUT}/${c.nro}-fallo.png`, fullPage: true }).catch(() => undefined);
            }
            resultados[c.nro] = { poliza: c.poliza, mensajes, ...res, segundos: Math.round((Date.now() - t0) / 1000), inicio: new Date(t0).toISOString(), fin: new Date().toISOString() };
            fs.writeFileSync(RESULTADOS, JSON.stringify(resultados, null, 1));
            consola.caso(c.nro, res.error ? 'FAIL' : 'VALIDACION', Date.now() - t0, res.error ? String(res.error) : `póliza ${c.poliza}`);
        }
    } finally {
        // Reporte HTML/PDF del proceso (lote + validaciones), una fila por caso con sus capturas
        await adjuntarReporteProceso(testInfo, 'exclusion');
        consola.total();
    }
});
