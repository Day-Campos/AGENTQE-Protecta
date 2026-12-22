import { test, Page, Locator } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { SctrLoginPage } from '../tests/pages/sctr-login.page';
import { credencialesDeUsuario } from '../tests/support/sctr-general/usuarios';
import { leerCasosProceso } from '../tests/support/data/sctr-procesos.excel';
import { ConsolaEjecucion } from '../tests/support/consola';
import { adjuntarReporteProceso } from '../tests/support/reporte-proceso';

/**
 * Validaciones de Renovación SCTR (REN-001, REN-002, REN-003, REN-040). Solo observa: nunca pulsa PROCESAR.
 *  - REN-001: mensaje del modal al ingresar a RENOVACIÓN DE PÓLIZA.
 *  - REN-002: se responde SÍ a "¿Desea generar renovación con modificación de datos?" → qué campos quedan editables.
 *  - REN-003: se responde NO → qué campos quedan editables (para comparar).
 *  - REN-040: mensaje de situación del cliente al seleccionar la póliza.
 */
const OUT = path.resolve(__dirname, '../reports/procesos/renovacion-validaciones');
const RESULTADOS = `${OUT}/resultados.json`;
fs.mkdirSync(OUT, { recursive: true });

// Pólizas desde la hoja "Renovación" de SCTR-General.xlsx (la emisión las copia ahí según la Grilla)
const POLIZA = new Map(leerCasosProceso('Renovación').map((c) => [c.nro, c.poliza]));
const CASOS = [
    { nro: 'REN-001', poliza: POLIZA.get('REN-001') ?? '', modificar: false },
    { nro: 'REN-002', poliza: POLIZA.get('REN-002') ?? '', modificar: true },
    { nro: 'REN-003', poliza: POLIZA.get('REN-003') ?? '', modificar: false },
    { nro: 'REN-040', poliza: POLIZA.get('REN-040') ?? '', modificar: false },
].filter(c => c.poliza && (!process.env.CASOS || process.env.CASOS.split(',').includes(c.nro)));

const hora = () => new Date().toTimeString().slice(0, 8);
// Consola resumida: una línea de color por caso y el tiempo total; el detalle solo con SCTR_DETALLE=1
const consola = new ConsolaEjecucion('RENOVACIÓN VALIDACIONES');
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
    for (let i = 0; i < 3 && (await ventana(page).isVisible().catch(() => false)); i++) { await pulsar(page, /^\s*(ok|aceptar|cerrar|cancelar|no)\s*$/i); await page.waitForTimeout(500); }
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

/** Campos del formulario: cuáles están habilitados y cuáles no. */
async function estadoCampos(page: Page) {
    return page.evaluate(() => {
        const vis = (el: Element) => !!(el as HTMLElement).offsetParent;
        const etiqueta = (el: Element) => {
            let c: Element | null = el;
            for (let i = 0; i < 4 && c; i++) {
                c = c.parentElement;
                const t = c?.querySelector('span, label, th');
                if (t && t.textContent?.trim()) return t.textContent.trim();
            }
            return el.getAttribute('name') || el.getAttribute('placeholder') || el.tagName;
        };
        const campos = [...document.querySelectorAll('input:not([type=hidden]), select, textarea, ng-select')].filter(vis).map(el => {
            const deshabilitado = (el as HTMLInputElement).disabled || el.hasAttribute('readonly') || el.classList.contains('ng-select-disabled') || el.getAttribute('ng-reflect-is-disabled') === 'true';
            const valor = el.tagName === 'SELECT' ? (el as HTMLSelectElement).selectedOptions[0]?.text : el.tagName === 'NG-SELECT' ? (el.querySelector('.ng-value-label') as HTMLElement | null)?.innerText : (el as HTMLInputElement).type === 'checkbox' || (el as HTMLInputElement).type === 'radio' ? String((el as HTMLInputElement).checked) : (el as HTMLInputElement).value;
            return { campo: etiqueta(el), name: el.getAttribute('name'), tipo: (el as HTMLInputElement).type || el.tagName.toLowerCase(), valor: (valor ?? '').toString().trim(), editable: !deshabilitado };
        });
        return campos;
    });
}

test('Validaciones de Renovación SCTR (sin procesar)', async ({ page }, testInfo) => {
    test.setTimeout(60 * 60_000);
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
                await irAConsulta(page);
                await page.locator('input[type=text]').filter({ visible: true }).first().fill(c.poliza);
                await page.getByRole('button', { name: /^\s*buscar\s*$/i }).filter({ visible: true }).first().click();
                await sinCarga(page, 60_000);
                const radio = page.locator('input[type=radio][name="policy"]').filter({ visible: true }).first();
                await radio.waitFor({ state: 'visible', timeout: 60_000 });
                await radio.check({ force: true }).catch(() => radio.click({ force: true }));
                await page.waitForTimeout(1_500);
                const tSel = await textoVentana(page);
                if (tSel) { mensajes.push(`al seleccionar la fila: ${tSel}`); await page.screenshot({ path: `${OUT}/${c.nro}-msg-seleccion.png` }); await pulsar(page, /^\s*(ok|aceptar|cerrar)\s*$/i); }
                await page.locator('label').filter({ hasText: /^\s*renovar\s*$/i }).filter({ visible: true }).first().click();
                // Hasta 90 s registrando todos los avisos (modificación de datos, estado de cuenta, etc.)
                let n = 0; let quieto = 0; let cargandoSeg = 0; let recargas = 0;
                for (const fin = Date.now() + 240_000; Date.now() < fin;) {
                    const t = await textoVentana(page);
                    if (t) {
                        n++; quieto = 0;
                        mensajes.push(`aviso ${n}: ${t}`);
                        log(c.nro, `aviso ${n}: ${t.slice(0, 200)}`);
                        await page.screenshot({ path: `${OUT}/${c.nro}-aviso-${n}.png` });
                        if (/modificaci[oó]n de datos/i.test(t)) await pulsar(page, c.modificar ? /^\s*s[ií]\s*$/i : /^\s*no\s*$/i);
                        else if (/estado de cuenta/i.test(t)) await pulsar(page, /^\s*cancelar\s*$/i);
                        else if (!(await pulsar(page, /^\s*(ok|aceptar|cerrar|entendido)\s*$/i))) {
                            // Avisos que solo tienen la X (p. ej. "Restablecimiento de Condiciones")
                            const x = ventana(page).locator('button.close, .swal2-close, [aria-label*="close" i], [aria-label*="cerrar" i], button:has-text("×")').first();
                            if (await x.isVisible().catch(() => false)) await x.click({ timeout: 5_000 }).catch(() => undefined);
                            else await page.keyboard.press('Escape').catch(() => undefined);
                        }
                        await page.waitForTimeout(1_000);
                        continue;
                    }
                    const cargando = await page.locator('div.loadingScreen').first().isVisible().catch(() => false);
                    cargandoSeg = cargando ? cargandoSeg + 0.5 : 0;
                    if (cargandoSeg >= 60 && recargas < 2) { recargas++; cargandoSeg = 0; mensajes.push(`formulario cargando más de 60 s: se actualizó la página (${recargas})`); log(c.nro, 'cargando más de 60 s: se actualiza la página'); await page.reload().catch(() => undefined); }
                    quieto = !cargando && /transaccion\/renew/.test(page.url()) ? quieto + 1 : 0;
                    if (quieto >= 20 && (n >= 1 || recargas > 0)) break; // 10 s sin avisos ni carga
                    await page.waitForTimeout(500);
                }
                await sinCarga(page);
                res = { url: page.url(), modificacion: c.modificar ? 'SÍ' : 'NO', campos: await estadoCampos(page) };
                await page.screenshot({ path: `${OUT}/${c.nro}-formulario.png`, fullPage: true });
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
        await adjuntarReporteProceso(testInfo, 'renovacion');
        consola.total();
    }
});
