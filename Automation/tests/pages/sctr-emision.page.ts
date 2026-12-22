import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base.page';
import { environment } from '../support/environment';

/** Pantalla "Emitir póliza" (SCTR > Póliza > Emisión, /sctr/poliza/emitir) y la grilla de "Consulta de Cotización". */
export type EstadoCotizacion = {
    cotizacion: string;
    estado: string;
    poliza: string;
    polizaSalud: string;
    polizaPension: string;
    /** Color del sombreado de la fila: lo que el QA ve al buscar la cotización. */
    sombreado: 'rojo' | 'verde' | 'sin sombreado' | 'otro';
    colorCss: string;
};

const RENOVACIONES = ['Mensual', 'Bimestral', 'Trimestral', 'Semestral', 'Anual'];

export class SctrEmisionPage extends BasePage {
    constructor(page: Page) {
        super(page);
    }

    // ---------- Localizadores: emisión ----------
    private campoCotizacion() { return this.page.locator('input[name="nrocotizacion"]'); }
    private botonBuscar() { return this.page.getByRole('button', { name: /buscar/i }); }
    private campoNroDocumento() { return this.page.locator('input[name="NUM_DOCUMENTO"]'); }
    private selectRenovacion() { return this.page.locator('select[name="tipoRenovacion"]'); }
    private selectFrecuencia() { return this.page.locator('select[name="frecuenciaPago"]'); }
    private inputPlanilla() { return this.page.locator('input[type="file"]').first(); }
    private botonValidar() { return this.page.getByRole('button', { name: /validar/i }); }
    private botonProcesar() { return this.page.getByRole('button', { name: /procesar/i }); }
    private pantallaCarga() { return this.page.locator('div.loadingScreen').first(); }
    /** Ventana emergente de la aplicación: SweetAlert (role="dialog") o modal de Bootstrap. */
    private ventana() { return this.page.locator('[role="dialog"], .swal2-popup, .modal.show .modal-content').filter({ visible: true }).last(); }

    /** Clic que no se rinde ante un aviso emergente (toast) que tape el botón unos segundos: reintenta y al final fuerza. */
    private async clic(l: Locator) {
        await l.click({ timeout: 8_000 }).catch(() => l.click({ force: true, timeout: 8_000 }));
    }

    // ---------- Acciones: emisión ----------
    async esperarCarga() {
        await this.pantallaCarga().waitFor({ state: 'visible', timeout: 500 }).catch(() => undefined);
        await expect(this.pantallaCarga()).toBeHidden({ timeout: environment.sctrTimeoutMs });
    }

    /** Pantalla de emisión lista. Si la plataforma se queda en "cargando" (lentitud de QA) se recarga la página (máx. 3 intentos). */
    async esperarListo() {
        for (let intento = 1; ; intento++) {
            try {
                await expect(this.campoCotizacion()).toBeVisible({ timeout: environment.sctrTimeoutMs });
                await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
                await this.esperarCarga();
                return;
            } catch (e) {
                if (intento >= 3) throw new Error(`La pantalla de emisión no terminó de cargar tras ${intento} intentos (plataforma lenta): ${(e as Error).message.split('\n')[0]}`);
                await this.page.reload().catch(() => undefined);
            }
        }
    }

    /** Busca la cotización y espera a que la aplicación cargue contratante y póliza. Devuelve false si no se cargó (mensaje en la ventana). */
    async buscarCotizacion(numero: string): Promise<boolean> {
        await this.campoCotizacion().fill(numero);
        await this.clic(this.botonBuscar());
        const cargada = await this.page.waitForFunction(
            () => ((document.querySelector('input[name="NUM_DOCUMENTO"]') as HTMLInputElement | null)?.value ?? '').length > 5,
            null, { timeout: environment.sctrTimeoutMs },
        ).then(() => true, () => false);
        await this.esperarCarga().catch(() => undefined);
        await this.page.waitForTimeout(1_500); // la póliza (renovación, fechas) se rellena un instante después del contratante
        return cargada;
    }

    async seleccionarRenovacion(tipo: string) {
        const buscado = tipo.trim().toLowerCase();
        const valor = await this.selectRenovacion().locator('option').evaluateAll(
            (opciones, t) => (opciones as HTMLOptionElement[]).find((o) => o.text.trim().toLowerCase() === t)?.value, buscado);
        if (valor === undefined) throw new Error(`Tipo Renovación "${tipo}" no existe en la aplicación (válidos: ${RENOVACIONES.join(', ')})`);
        await this.selectRenovacion().selectOption(valor);
        await expect(this.selectRenovacion()).toHaveValue(valor);
        // La frecuencia de pago (campo deshabilitado) la completa la aplicación sola, de forma asíncrona: se espera a que tenga valor
        const frecuencia = this.selectFrecuencia();
        await expect.poll(() => frecuencia.inputValue(), { timeout: 20_000, message: 'La aplicación no completó la Frecuencia de pago' }).not.toBe('');
    }

    /** Selecciona el archivo en "Carga de planilla". La app reacciona con un aviso "Debe ingresar tipo de renovación…" (se cierra aparte). */
    async subirTrama(ruta: string) {
        await this.inputPlanilla().setInputFiles(ruta);
        // Se sigue apenas aparece el aviso de la app (máx. 4 s) en lugar de una espera fija
        await this.ventana().waitFor({ state: 'visible', timeout: 4_000 }).catch(() => undefined);
    }

    async validarTrama() {
        await this.clic(this.botonValidar());
        await this.esperarCarga().catch(() => undefined);
    }

    /** Marca/desmarca una casilla de la sección Modalidades de facturación (por nombre de campo o por texto de su etiqueta). */
    async marcarCasilla(etiqueta: RegExp, nombreCampo?: string) {
        const porNombre = nombreCampo ? this.page.locator(`input[type="checkbox"][name="${nombreCampo}"]`) : undefined;
        const etiquetas = this.page.locator('label').filter({ hasText: etiqueta });
        const casilla: Locator = porNombre && (await porNombre.count()) ? porNombre.first() : this.page.getByRole('checkbox', { name: etiqueta }).first();
        await this.esperarCarga().catch(() => undefined);
        if (await casilla.count()) {
            if (await casilla.isChecked().catch(() => false)) return;
            // Acumulada/Mixta se habilitan recién tras marcar REGULA MES VENCIDO: se espera a que estén habilitadas
            await expect(casilla).toBeEnabled({ timeout: 10_000 }).catch(() => undefined);
            await casilla.check({ force: true, timeout: 5_000 }).catch(() => undefined);
            if (await casilla.isChecked().catch(() => false)) return;
        }
        // Casillas con estilo propio: el clic va a la etiqueta
        if (!(await etiquetas.count())) throw new Error(`No se encontró la casilla "${etiqueta.source}" en la pantalla de emisión`);
        await etiquetas.first().click({ timeout: 10_000 }).catch(() => etiquetas.first().click({ force: true, timeout: 10_000 }));
        await this.page.waitForTimeout(800);
        if ((await casilla.count()) && !(await casilla.isChecked().catch(() => true)))
            throw new Error(`La casilla "${etiqueta.source}" no quedó marcada (¿deshabilitada en la aplicación?)`);
    }

    async casillaMarcada(etiqueta: RegExp, nombreCampo?: string): Promise<boolean> {
        const c = nombreCampo ? this.page.locator(`input[type="checkbox"][name="${nombreCampo}"]`).first() : this.page.getByRole('checkbox', { name: etiqueta }).first();
        return c.isChecked().catch(() => false);
    }

    /**
     * Qué datos ingresados ya no están en el formulario (un re-render de Angular los borra). Devuelve la lista de campos perdidos;
     * vacía = el formulario conserva todo. Una casilla solo cuenta como perdida si existe en el DOM y está desmarcada.
     */
    async datosPerdidos(esperado: { tipoRenovacion: string; casillas: Array<{ etiqueta: RegExp; nombreCampo?: string; nombre: string }> }): Promise<string[]> {
        await this.esperarCarga().catch(() => undefined);
        const perdidos: string[] = [];
        const documento = await this.campoNroDocumento().inputValue().catch(() => '');
        if (documento.trim().length <= 5) perdidos.push('cotización cargada (contratante)');
        const renovacion = await this.selectRenovacion().evaluate((s) => { const sel = s as HTMLSelectElement; return sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : ''; }).catch(() => '');
        if (renovacion.trim().toLowerCase() !== esperado.tipoRenovacion.trim().toLowerCase()) perdidos.push(`tipo de renovación (hay "${renovacion.trim()}")`);
        if (!(await this.selectFrecuencia().inputValue().catch(() => ''))) perdidos.push('frecuencia de pago');
        for (const c of esperado.casillas) {
            const casilla = c.nombreCampo && (await this.page.locator(`input[type="checkbox"][name="${c.nombreCampo}"]`).count())
                ? this.page.locator(`input[type="checkbox"][name="${c.nombreCampo}"]`).first()
                : this.page.getByRole('checkbox', { name: c.etiqueta }).first();
            if ((await casilla.count()) && !(await casilla.isChecked().catch(() => true))) perdidos.push(c.nombre);
        }
        return perdidos;
    }

    async renovacionActual(): Promise<string> {
        return this.selectRenovacion().evaluate((s) => { const sel = s as HTMLSelectElement; return sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text.trim() : ''; }).catch(() => '');
    }

    /** Diagnóstico: renovación seleccionada y estado (existe/habilitada/marcada) de las casillas de facturación. */
    async estadoFacturacion(): Promise<string> {
        const renov = await this.selectRenovacion().evaluate((s) => { const sel = s as HTMLSelectElement; return sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text.trim() : ''; }).catch(() => '?');
        const partes = [`renovación=${renov}`];
        for (const [n, re] of [['RMV', /regula\s+mes\s+vencido/i], ['acumulada', /facturaci[oó]n acumulada/i], ['mixta', /facturaci[oó]n mixta/i]] as const) {
            const c = this.page.getByRole('checkbox', { name: re }).first();
            if (!(await c.count())) { partes.push(`${n}=no existe`); continue; }
            const marcada = await c.isChecked().catch(() => undefined);
            const habil = await c.isEnabled().catch(() => undefined);
            partes.push(`${n}=${marcada ? 'marcada' : 'sin marcar'}${habil === false ? '(deshab.)' : ''}`);
        }
        return partes.join(' · ');
    }

    async facturacionAnticipada() { await this.marcarCasilla(/facturaci[oó]n anticipada/i, 'FAC_ANTICIPADA'); }
    /** Acumulada y Mixta solo se habilitan con "REGULA MES VENCIDO" marcado. */
    async regulaMesVencido() { await this.marcarCasilla(/regula\s+mes\s+vencido/i); }
    /**
     * Marca acumulada/mixta de inmediato tras REGULA MES VENCIDO: clic directo en la etiqueta (sin esperas). Un aviso con OK que la tape
     * lo cierra al instante el manejador de avisos del flujo antes del clic.
     */
    async marcarModalidadRapido(tipo: 'acumulada' | 'mixta') {
        const re = tipo === 'acumulada' ? /facturaci[oó]n acumulada/i : /facturaci[oó]n mixta/i;
        const etiqueta = this.page.locator('label').filter({ hasText: re }).first();
        await etiqueta.click({ timeout: 5_000 }).catch(() => etiqueta.click({ force: true, timeout: 5_000 }));
    }

    async facturacionAcumulada() { await this.marcarCasilla(/facturaci[oó]n acumulada/i); }
    async facturacionMixta() { await this.marcarCasilla(/facturaci[oó]n mixta/i); }

    /** true si el botón PROCESAR está visible y habilitado (espera hasta `timeout`). */
    async procesarDisponible(timeout = 45_000): Promise<boolean> {
        await this.esperarCarga().catch(() => undefined);
        const b = this.botonProcesar().filter({ visible: true }).first();
        if (!(await b.waitFor({ state: 'visible', timeout }).then(() => true, () => false))) return false;
        return expect(b).toBeEnabled({ timeout }).then(() => true, () => false);
    }

    async procesar() {
        await this.esperarCarga().catch(() => undefined);
        const b = this.botonProcesar().filter({ visible: true }).first();
        await b.waitFor({ state: 'visible', timeout: environment.sctrTimeoutMs });
        await expect(b).toBeEnabled({ timeout: 30_000 }).catch(() => undefined);
        await b.scrollIntoViewIfNeeded().catch(() => undefined);
        try {
            await this.clic(b);
        } catch {
            // Una capa (fondo de un aviso cerrado con Escape, toast) puede tapar el botón: se cierra lo que haya y se dispara el clic directo
            await this.page.keyboard.press('Escape').catch(() => undefined);
            await this.esperarCarga().catch(() => undefined);
            await b.dispatchEvent('click');
        }
    }

    // ---------- Ventanas emergentes ----------
    async esperarVentana(timeout: number): Promise<boolean> {
        return this.ventana().waitFor({ state: 'visible', timeout }).then(() => true, () => false);
    }
    async hayVentana(): Promise<boolean> { return this.ventana().isVisible().catch(() => false); }
    async textoVentana(): Promise<string> { return ((await this.ventana().innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim(); }

    /** Pulsa en la ventana el primer botón cuyo texto coincida. Devuelve el texto pulsado o undefined si no hay. */
    async pulsarEnVentana(boton: RegExp): Promise<string | undefined> {
        const candidatos = this.ventana().locator('button, a.btn, input[type="button"]').filter({ hasText: boton }).filter({ visible: true });
        if (!(await candidatos.count())) return undefined;
        const texto = ((await candidatos.first().innerText({ timeout: 2_000 }).catch(() => '')) || '').trim();
        // El aviso pudo cerrarlo ya el manejador automático: si al fallar el clic la ventana no está, se da por cerrada (sin esperar 60 s)
        await candidatos.first().click({ timeout: 5_000 }).catch(async (e) => { if (await this.hayVentana()) throw e; });
        return texto;
    }

    /** Elige el medio de pago en "Información del pago": son imágenes con título/alt (Transferencia, Cash, "Antes: Directo" = crédito). */
    async elegirMedioDePago(medio: 'credito' | 'cash' | 'transferencia'): Promise<boolean> {
        const v = this.ventana();
        const selectores: Record<typeof medio, string> = {
            credito: 'a[title*="Directo" i], img[alt*="Directa" i], a[title*="Cr" i], img[alt*="Cr" i]',
            cash: 'a[title="Cash" i], img[alt="Cash" i]',
            transferencia: 'a[title="Transferencia" i], img[alt="Transferencia" i]',
        };
        const candidato = v.locator(selectores[medio]).first();
        if (!(await candidato.count())) return false;
        await candidato.click({ timeout: 8_000 });
        return true;
    }

    // ---------- Consulta de Cotización ----------
    /** Busca el número en la grilla y lee estado, pólizas y sombreado de la fila. */
    async consultarCotizacion(numero: string): Promise<EstadoCotizacion | undefined> {
        const campo = this.page.getByPlaceholder('Número de Cotización');
        const fila = this.page.locator('table.table tbody tr').filter({ hasText: numero }).first();
        // Se ingresa el número y se pulsa "Buscar"; si la grilla no trae la fila (la app a veces ignora el primer clic) se repite una vez
        let encontrada = false;
        for (let intento = 1; intento <= 2 && !encontrada; intento++) {
            await this.esperarCarga().catch(() => undefined);
            await campo.waitFor({ state: 'visible', timeout: environment.sctrTimeoutMs });
            await campo.fill(numero);
            await this.clic(this.botonBuscar().filter({ visible: true }).first());
            await this.esperarCarga().catch(() => undefined);
            encontrada = await fila.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
        }
        if (!encontrada) return undefined;
        return fila.evaluate((tr, nro) => {
            const tabla = tr.closest('table')!;
            const titulos = [...tabla.querySelectorAll('thead td, thead th')].map((t) => (t.textContent ?? '').trim().toLowerCase());
            const celdas = [...tr.querySelectorAll('td')].map((td) => (td.textContent ?? '').replace(/\s+/g, ' ').trim());
            const col = (re: RegExp) => celdas[titulos.findIndex((t) => re.test(t))] ?? '';
            const digitos = (v: string) => (/\d{5,}/.exec(v) ?? [''])[0];
            const fondos = [tr, tr.closest('tbody'), ...tr.querySelectorAll('td')].filter(Boolean)
                .map((e) => getComputedStyle(e as Element).backgroundColor)
                .filter((c) => c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent');
            const css = fondos[0] ?? '';
            const [r, g, b] = css.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0];
            let sombreado: 'rojo' | 'verde' | 'sin sombreado' | 'otro' = 'sin sombreado';
            // Tonos pálidos incluidos: rosado de "pendiente de pago" (~rgb(255,235,238)) y verde claro de pagado
            if (css) sombreado = r >= g + 10 && r >= b + 8 ? 'rojo' : g >= r + 8 && g >= b + 5 ? 'verde' : 'otro';
            return {
                cotizacion: nro, estado: col(/^estado/), poliza: digitos(col(/^p[oó]liza/)),
                polizaSalud: digitos(col(/sctr salud/)), polizaPension: digitos(col(/sctr pensi/)), sombreado, colorCss: css,
            };
        }, numero);
    }
}
