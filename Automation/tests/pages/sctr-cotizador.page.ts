import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './base.page';
import { environment } from '../support/environment';
import { normalizarTexto } from '../support/data/cotizacion-sctr.excel';

export type SeccionSctr = 'SALUD' | 'PENSIÓN';
export const SECCIONES_SCTR: SeccionSctr[] = ['SALUD', 'PENSIÓN'];

/** Estado del formulario leído de la UI antes de generar la cotización (evidencia para los `then`). */
export type EstadoFormularioSctr = {
    oficina: string;
    /** Propuesta (Gasto por asesoría) que la aplicación muestra para el producto, por sección. */
    propuestas: Partial<Record<SeccionSctr, { marcada: boolean; valor: string }>>;
    categorias: Record<string, { trabajadores: string; planilla: string }>;
    producto: string;
    tipoTasa: string;
    tarifarios: Partial<Record<SeccionSctr, string>>;
    primaMinima: Partial<Record<SeccionSctr, { marcada: boolean; valor: string }>>;
    secciones: SeccionSctr[];
    trabajosEnMina: boolean;
    actividad: string;
    subActividad: string;
    ubicacion: { departamento: string; provincia: string; distrito: string };
};

/** Valor del Excel (Productos) → opción del combo PRODUCTOS (*) en la aplicación. */
const PRODUCTOS_APP: Record<string, string> = {
    'salud': 'SCTR - Salud',
    'pension': 'SCTR - Pensiones',
    'ambos productos': 'Ambos productos',
};

export function opcionProductoApp(productoExcel: string): string {
    const opcion = PRODUCTOS_APP[normalizarTexto(productoExcel)];
    if (!opcion) throw new Error(`Producto "${productoExcel}" no reconocido (Salud, Pensión o Ambos Productos)`);
    return opcion;
}

/** La aplicación no ofrece el valor de la fila en un catálogo cerrado (select / ng-select): no admite texto libre. */
export class OpcionNoDisponibleError extends Error {
    constructor(mensaje: string, readonly captura?: Buffer) {
        super(mensaje);
    }
}

function opcionNoDisponible(campo: string, texto: string, opciones: string[]): string {
    const validas = opciones.filter((o) => !/^(seleccionar|seleccione)$/i.test(o.trim()));
    const muestra = validas.slice(0, 12).join(' | ') + (validas.length > 12 ? ` | … (${validas.length} en total)` : '');
    return `${campo} "${texto}" no aceptado: la aplicación no lo ofrece en su catálogo (opciones: ${muestra || 'ninguna'})`;
}

/** Pantalla Cotizador SCTR (/extranet/sctr/cotizador, componente app-pd-sctr-quotation). */
export class SctrCotizadorPage extends BasePage {
    constructor(page: Page) {
        super(page);
    }

    // ---------- Localizadores ----------
    private raiz() { return this.page.locator('app-pd-sctr-quotation'); }
    private pantallaCarga() { return this.raiz().locator('div.loadingScreen'); }
    /** Bloque de un campo: <div class="col-sm-*"><span>ETIQUETA</span> control </div>. */
    private campo(etiqueta: string) {
        const exacta = new RegExp(`^\\s*${etiqueta.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i');
        return this.raiz().locator('div[class*="col-sm"]').filter({ has: this.page.locator('span', { hasText: exacta }) }).last();
    }
    private selectTipoDocumento() { return this.campo('TIPO DOCUMENTO (*)').locator('select'); }
    private campoNroDocumento() { return this.raiz().getByRole('textbox', { name: 'Nro Documento' }); }
    private botonBuscar() { return this.raiz().getByRole('button', { name: 'Buscar' }); }
    private campoRazonSocial() { return this.raiz().getByRole('textbox', { name: 'Razón Social' }); }
    private tablaBrokers() { return this.raiz().locator('table').filter({ has: this.page.getByRole('columnheader', { name: 'Oficina de producción' }) }); }
    private filaBroker() { return this.tablaBrokers().locator('tbody tr').filter({ has: this.page.locator('ng-select[placeholder="Seleccionar Oficina"]') }).first(); }
    private selectProductos() { return this.campo('PRODUCTOS (*)').locator('select'); }
    private casillaTrabajosEnMina() { return this.raiz().getByRole('checkbox', { name: '¿Trabajos en mina?' }); }
    private ngSelect(etiqueta: string) { return this.campo(etiqueta).locator('ng-select'); }
    private selectTarifario(seccion: SeccionSctr) { return this.campo(`TARIFARIO ${seccion} (*)`).locator('select'); }
    private tablaCotizador() { return this.raiz().locator('table').filter({ has: this.page.getByRole('columnheader', { name: 'TOTAL TRABAJADORES' }) }); }
    private filaCategoria(categoria: string) {
        return this.tablaCotizador().getByRole('row').filter({ has: this.page.getByRole('cell', { name: categoria, exact: true }) });
    }
    private botonCalcular() { return this.raiz().getByRole('button', { name: 'Calcular' }); }
    private encabezadoSeccion(seccion: SeccionSctr) { return this.raiz().locator('h5', { hasText: `SCTR ${seccion}` }); }
    /** Columna de resultados de una sección: Prima Mínima, casilla Prima Mínima Propuesta y tabla de conceptos. */
    private seccion(seccion: SeccionSctr) {
        // `has` se evalúa relativo al div: el encabezado no debe anclarse a raiz()
        return this.raiz().locator('div.col-sm-6').filter({ has: this.page.locator('h5', { hasText: `SCTR ${seccion}` }) }).last();
    }
    private casillaPrimaMinima(seccion: SeccionSctr) { return this.seccion(seccion).getByRole('checkbox', { name: 'PRIMA MÍNIMA PROPUESTA' }); }
    private campoPrimaMinima(seccion: SeccionSctr) {
        return this.seccion(seccion).locator('div.col-sm-6').filter({ has: this.page.getByRole('checkbox', { name: 'PRIMA MÍNIMA PROPUESTA' }) }).locator('input[type="text"]');
    }
    private botonAceptar() { return this.raiz().getByRole('button', { name: 'Aceptar', exact: true }); }

    // ---------- Navegación ----------
    /** Espera a que el cotizador termine su carga inicial (si se interactúa antes, la app reinicia el Tipo Documento). */
    async esperarListo() {
        await expect(this.page).toHaveURL(/\/sctr\/cotizador/);
        await expect(this.selectTipoDocumento().locator('option', { hasText: 'RUC' })).toBeAttached({ timeout: environment.sctrTimeoutMs });
        await this.page.waitForLoadState('networkidle', { timeout: environment.sctrTimeoutMs }).catch(() => undefined);
        await this.esperarCarga();
    }

    // ---------- Acciones ----------
    async esperarCarga() {
        await this.pantallaCarga().waitFor({ state: 'visible', timeout: 500 }).catch(() => undefined);
        await expect(this.pantallaCarga()).toBeHidden({ timeout: environment.sctrTimeoutMs });
    }

    async buscarContratante(tipoDocumento: string, nroDocumento: string) {
        await this.elegirOpcionSelect(this.selectTipoDocumento(), tipoDocumento, 'Tipo Documento');
        await this.campoNroDocumento().click();
        await this.campoNroDocumento().pressSequentially(nroDocumento);
        await expect(this.campoNroDocumento()).toHaveValue(nroDocumento);
        await expect(this.selectTipoDocumento()).not.toHaveValue('-1');
        await this.botonBuscar().click();
        await this.esperarCarga();
    }

    async contratanteEncontrado(): Promise<boolean> {
        return ((await this.campoRazonSocial().inputValue().catch(() => '')) ?? '').trim().length > 0;
    }

    async seleccionarOficina(oficina: string) {
        await expect(this.filaBroker()).toBeVisible({ timeout: environment.sctrTimeoutMs });
        await this.elegirOpcionNgSelect(this.filaBroker().locator('ng-select'), oficina, 'Oficina');
        await this.esperarCarga();
    }

    async seleccionarProducto(productoExcel: string) {
        await this.elegirOpcionSelect(this.selectProductos(), opcionProductoApp(productoExcel), 'Productos');
        await this.esperarCarga();
    }

    /** ¿La aplicación muestra la propuesta (Gasto por asesoría) de la sección para el producto elegido? (Q32) */
    async propuestaDisponible(seccion: SeccionSctr): Promise<boolean> {
        return (await this.indicePropuesta(seccion)) >= 0;
    }

    /** Marca PROPUESTA de "GASTO POR ASESORÍA <sección>" e ingresa el valor en la fila del broker. */
    async ingresarPropuesta(seccion: SeccionSctr, valor: string) {
        const indice = await this.indicePropuesta(seccion);
        if (indice < 0) throw new Error(`La aplicación no muestra la propuesta de ${seccion}`);
        const casilla = this.tablaBrokers().locator('thead th').nth(indice).getByRole('checkbox');
        if (!(await casilla.isChecked())) await casilla.click();
        await expect(casilla).toBeChecked();
        const campo = this.filaBroker().locator('td').nth(indice).locator('input');
        // Observado (2026-12-11): con TARIFARIO PENSIÓN SCTR 2026 V3 la app marca la casilla pero deja el campo deshabilitado
        const habilitado = await expect(campo).toBeEnabled({ timeout: 10_000 }).then(() => true, () => false);
        if (!habilitado) throw new Error(`La aplicación deja deshabilitado el campo PROPUESTA de ${seccion} tras marcar la casilla: no admite el valor ${valor}`);
        await campo.fill(valor);
    }

    async marcarTrabajosEnMina(marcar: boolean) {
        await this.casillaTrabajosEnMina().setChecked(marcar);
        await this.esperarCarga();
    }

    async seleccionarTipoTasa(tipoTasa: string) {
        if (normalizarTexto(await this.valorNgSelect('TIPO DE TASA')) === normalizarTexto(tipoTasa)) return;
        await this.elegirOpcionNgSelect(this.ngSelect('TIPO DE TASA'), tipoTasa, 'Tipo de Tasa');
        await this.esperarCarga();
    }

    async tarifarioVisible(seccion: SeccionSctr): Promise<boolean> {
        return this.selectTarifario(seccion).isVisible();
    }

    /** Con tarifario se elige por nombre; vacío (el Excel ya no lo trae) se elige el primero de la lista. */
    async seleccionarTarifario(seccion: SeccionSctr, tarifario = '') {
        if (tarifario.trim()) await this.elegirOpcionSelect(this.selectTarifario(seccion), tarifario, `Tarifario ${seccion}`);
        else await this.elegirPrimeraOpcionSelect(this.selectTarifario(seccion), `Tarifario ${seccion}`);
        await this.esperarCarga();
    }

    /** Prima Mínima Propuesta de la sección: con valor se marca y se ingresa (REQ-5.3); vacía no se marca (REQ-5.4). */
    async configurarPrimaMinima(seccion: SeccionSctr, valor: string) {
        const casilla = this.casillaPrimaMinima(seccion);
        await expect(casilla).toBeVisible();
        if (!valor) {
            if (await casilla.isChecked()) await casilla.click();
            await expect(casilla).not.toBeChecked();
            return;
        }
        if (!(await casilla.isChecked())) await casilla.click();
        await expect(casilla).toBeChecked();
        const campo = this.campoPrimaMinima(seccion);
        await expect(campo).toBeEnabled();
        await campo.fill(valor);
        // La app recalcula (GetReTariff) al salir del campo. Si se hace clic en otra cosa antes de que termine,
        // el re-render se come ese clic ("Aceptar" no abre la confirmación; la otra casilla no se marca).
        const recalculo = this.page.waitForResponse((r) => /GetReTariff/i.test(r.url()), { timeout: environment.sctrTimeoutMs });
        await campo.press('Tab');
        await recalculo;
        await this.esperarCarga();
        await expect(casilla).toBeChecked();
        await expect(campo).toHaveValue(valor);
    }

    async ingresarCategoria(categoria: string, trabajadores: string, planilla: string) {
        const campos = this.filaCategoria(categoria).getByRole('textbox');
        await expect(campos).toHaveCount(2);
        await campos.nth(0).fill(trabajadores);
        await campos.nth(1).fill(planilla);
        // Al salir del campo de trabajadores la app puede recalcular y pisar la planilla (con cifras grandes la deja cortada):
        // se espera un momento y, si el valor ya no es el del Excel, se vuelve a escribir (máx. 3 veces).
        const solo = (v: string) => v.replace(/\D/g, '');
        for (let i = 0; i < 3; i++) {
            await this.page.waitForTimeout(600);
            if (solo(await campos.nth(1).inputValue()) === solo(planilla) && solo(await campos.nth(0).inputValue()) === solo(trabajadores)) break;
            await campos.nth(0).fill(trabajadores);
            await campos.nth(1).fill(planilla);
        }
    }

    async calcular() {
        await this.botonCalcular().click();
        await this.esperarCarga();
    }

    async aceptar() {
        await this.botonAceptar().click();
        await this.esperarCarga();
    }

    /** La app completa Departamento, Provincia y Distrito tras elegir el producto, a veces en dos pasos: espera a que estén los 3. */
    async esperarUbicacion(timeout = 15_000) {
        await expect.poll(async () => (await Promise.all(['DEPARTAMENTO (*)', 'PROVINCIA (*)', 'DISTRITO (*)']
            .map((e) => this.valorNgSelect(e)))).every((v) => v !== ''), { timeout }).toBe(true).catch(() => undefined);
    }

    /**
     * Propuesta (%) de la tabla SCTR <sección>: se habilita después de Calcular, solo en las categorías con trabajadores.
     * Escribe el valor en las casillas habilitadas, sale del campo y espera el recálculo de la aplicación.
     */
    async ingresarPropuestaPorcentaje(seccion: SeccionSctr, valor: string): Promise<string[]> {
        const bloque = this.seccion(seccion);
        const escritas: string[] = [];
        for (const categoria of ['Administrativo', 'Obrero', 'Obrero Alto Riesgo']) {
            const campo = bloque.getByRole('row').filter({ has: this.page.getByRole('cell', { name: categoria, exact: true }) }).locator('input[type="text"]').first();
            if (!(await campo.count()) || !(await campo.isEnabled())) continue;
            await campo.scrollIntoViewIfNeeded();
            await campo.fill(valor);
            const recalculo = this.page.waitForResponse((r) => /GetReTariff|Quotation|Tariff/i.test(r.url()), { timeout: 8_000 }).catch(() => undefined);
            await campo.press('Tab');
            await recalculo;
            await this.esperarCarga();
            escritas.push(categoria);
        }
        if (!escritas.length) throw new Error(`La aplicación no habilitó ninguna casilla Propuesta (%) en SCTR ${seccion}`);
        return escritas;
    }

    // ---------- Comentario y archivos de sustento ----------
    private campoComentario() { return this.raiz().locator('textarea[placeholder="Comentario"]'); }
    private inputArchivos() { return this.raiz().locator('input[type="file"]'); }
    private filasArchivos() {
        return this.raiz().locator('table').filter({ has: this.page.getByRole('columnheader', { name: 'Nombre' }) })
            .filter({ has: this.page.getByRole('columnheader', { name: 'Tamaño' }) }).locator('tbody tr');
    }

    /** Escribe el comentario; devuelve lo que quedó en el campo (la aplicación limita a 4000 caracteres). */
    async escribirComentario(texto: string): Promise<string> {
        await this.campoComentario().scrollIntoViewIfNeeded();
        await this.campoComentario().fill(texto);
        return this.campoComentario().inputValue();
    }

    async subirArchivos(rutas: string[]) {
        await this.inputArchivos().setInputFiles(rutas);
        await expect(this.filasArchivos()).toHaveCount(rutas.length, { timeout: 15_000 });
        await this.filasArchivos().last().scrollIntoViewIfNeeded();
    }

    async nombresArchivosCargados(): Promise<string[]> {
        return (await this.filasArchivos().locator('td:first-child').allInnerTexts()).map((t) => t.trim());
    }

    /** Elimina (papelera de la columna Acción) el archivo cargado con ese nombre. */
    async eliminarArchivo(nombre: string) {
        const antes = await this.filasArchivos().count();
        await this.filasArchivos().filter({ hasText: nombre }).first().locator('td').last().locator('button, a, i, img, svg, span').first().click();
        await expect(this.filasArchivos()).toHaveCount(antes - 1, { timeout: 10_000 });
    }

    // ---------- Lectura de estado ----------
    async seccionesVisibles(): Promise<SeccionSctr[]> {
        const visibles: SeccionSctr[] = [];
        for (const s of SECCIONES_SCTR) if (await this.encabezadoSeccion(s).isVisible()) visibles.push(s);
        return visibles;
    }

    async leerEstado(): Promise<EstadoFormularioSctr> {
        const secciones = await this.seccionesVisibles();
        const tarifarios: EstadoFormularioSctr['tarifarios'] = {};
        const primaMinima: EstadoFormularioSctr['primaMinima'] = {};
        for (const s of SECCIONES_SCTR) {
            if (await this.tarifarioVisible(s)) tarifarios[s] = await this.opcionSeleccionada(this.selectTarifario(s));
        }
        for (const s of secciones) {
            primaMinima[s] = {
                marcada: await this.casillaPrimaMinima(s).isChecked(),
                valor: await this.valorSiExiste(this.campoPrimaMinima(s)),
            };
        }
        const propuestas: EstadoFormularioSctr['propuestas'] = {};
        for (const s of SECCIONES_SCTR) {
            const indice = await this.indicePropuesta(s);
            if (indice < 0) continue;
            propuestas[s] = {
                marcada: await this.tablaBrokers().locator('thead th').nth(indice).getByRole('checkbox').isChecked(),
                valor: await this.valorSiExiste(this.filaBroker().locator('td').nth(indice).locator('input')),
            };
        }
        const categorias: EstadoFormularioSctr['categorias'] = {};
        for (const c of ['Administrativo', 'Obrero', 'Obrero Alto Riesgo']) {
            const campos = this.filaCategoria(c).getByRole('textbox');
            categorias[c] = { trabajadores: await this.valorSiExiste(campos.nth(0)), planilla: await this.valorSiExiste(campos.nth(1)) };
        }
        const oficina = this.filaBroker().locator('.ng-value-label');
        return {
            oficina: (await oficina.count()) ? (await oficina.first().innerText()).trim() : '',
            propuestas,
            categorias,
            producto: await this.opcionSeleccionada(this.selectProductos()),
            tipoTasa: await this.valorNgSelect('TIPO DE TASA'),
            tarifarios,
            primaMinima,
            secciones,
            trabajosEnMina: await this.casillaTrabajosEnMina().isChecked(),
            actividad: await this.valorNgSelect('ACTIVIDAD A REALIZAR (*)'),
            subActividad: await this.valorNgSelect('SUB-ACTIVIDADES (*)'),
            ubicacion: {
                departamento: await this.valorNgSelect('DEPARTAMENTO (*)'),
                provincia: await this.valorNgSelect('PROVINCIA (*)'),
                distrito: await this.valorNgSelect('DISTRITO (*)'),
            },
        };
    }

    // ---------- Validaciones ----------
    /** REQ-7: por sección, Tasa Neta, Propuesta (%), Prima Mensual, Prima Neta, Prima Comercial, IGV y Prima Comercial Total con valor. */
    async validarResultados(seccion: SeccionSctr) {
        const bloque = this.seccion(seccion);
        for (const columna of ['Tasa Neta', 'Propuesta (%)', 'Prima Mensual']) {
            await expect(bloque.getByRole('columnheader', { name: columna, exact: true })).toBeVisible();
        }
        for (const concepto of ['Prima Neta', 'Prima Comercial', 'IGV', 'Prima Comercial Total']) {
            const fila = bloque.getByRole('row').filter({ has: this.page.getByRole('cell', { name: concepto, exact: true }) });
            await expect(fila.getByRole('cell').last()).toHaveText(/\d/);
        }
        for (const categoria of ['Administrativo', 'Obrero', 'Obrero Alto Riesgo']) {
            const fila = bloque.getByRole('row').filter({ has: this.page.getByRole('cell', { name: categoria, exact: true }) });
            await expect(fila.getByRole('cell').nth(1)).toHaveText(/\d/); // Tasa Neta
            await expect(fila.getByRole('cell').last()).toHaveText(/\d/); // Prima Mensual
        }
    }

    // ---------- Utilidades privadas ----------
    private async indicePropuesta(seccion: SeccionSctr): Promise<number> {
        const encabezados = (await this.tablaBrokers().locator('thead th').allInnerTexts()).map(normalizarTexto);
        const gasto = encabezados.indexOf(normalizarTexto(`GASTO POR ASESORÍA ${seccion}`));
        return gasto >= 0 && encabezados[gasto + 1] === 'propuesta' ? gasto + 1 : -1;
    }

    /** Valor de un campo si existe; '' si la app aún no lo muestra (p. ej. cotizador sin tasas antes del tarifario). */
    private async valorSiExiste(campo: Locator): Promise<string> {
        return (await campo.count()) ? (await campo.first().inputValue()).trim() : '';
    }

    private async valorNgSelect(etiqueta: string): Promise<string> {
        const valor = this.campo(etiqueta).locator('.ng-value-label');
        return (await valor.count()) ? (await valor.first().innerText()).trim() : '';
    }

    private async opcionSeleccionada(select: Locator): Promise<string> {
        return select.evaluate((s: HTMLSelectElement) => (s.selectedIndex >= 0 ? s.options[s.selectedIndex].text.replace(/\s+/g, ' ').trim() : ''));
    }

    /** Elige la primera opción real de un <select>, saltando el marcador ("Seleccione", valor vacío o -1). */
    private async elegirPrimeraOpcionSelect(select: Locator, campo: string) {
        await expect(select).toBeEnabled();
        const opciones = await select.locator('option').evaluateAll((os) =>
            os.map((o) => ({ valor: (o as HTMLOptionElement).value, texto: (o.textContent ?? '').replace(/\s+/g, ' ').trim() })));
        const opcion = opciones.find((o) => o.valor !== '' && o.valor !== '-1' && !/^(--\s*)?selecc?ion/i.test(o.texto));
        if (!opcion) throw new Error(`La aplicación no ofrece opciones en ${campo}`);
        await select.selectOption(opcion.valor);
        await expect(select).toHaveValue(opcion.valor);
    }

    /** Elige en un <select> la opción cuyo texto coincide sin distinguir mayúsculas, tildes ni espacios repetidos. */
    private async elegirOpcionSelect(select: Locator, texto: string, campo: string) {
        await expect(select).toBeEnabled();
        const opciones = await select.locator('option').evaluateAll((os) =>
            os.map((o) => ({ valor: (o as HTMLOptionElement).value, texto: (o.textContent ?? '').replace(/\s+/g, ' ').trim() })));
        const opcion = opciones.find((o) => normalizarTexto(o.texto) === normalizarTexto(texto));
        if (!opcion) throw new Error(opcionNoDisponible(campo, texto, opciones.map((o) => o.texto)));
        await select.selectOption(opcion.valor);
        await expect(select).toHaveValue(opcion.valor);
    }

    /** Elige en un ng-select la opción cuyo texto coincide sin distinguir mayúsculas, tildes ni espacios repetidos. */
    private async elegirOpcionNgSelect(ngSelect: Locator, texto: string, campo: string) {
        await ngSelect.locator('.ng-select-container').click();
        const opciones = this.page.locator('ng-dropdown-panel').getByRole('option');
        await expect(opciones.first()).toBeVisible();
        const textos = (await opciones.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
        const indice = textos.findIndex((t) => normalizarTexto(t) === normalizarTexto(texto));
        if (indice < 0) {
            // Captura con el desplegable abierto: evidencia de que la aplicación no ofrece el valor
            const evidencia = await this.page.screenshot({ timeout: 15_000 }).catch(() => undefined);
            await this.page.keyboard.press('Escape');
            throw new OpcionNoDisponibleError(opcionNoDisponible(campo, texto, textos), evidencia);
        }
        await opciones.nth(indice).click();
        await expect.poll(async () => normalizarTexto(await ngSelect.locator('.ng-value-label').innerText().catch(() => '')))
            .toBe(normalizarTexto(texto));
    }
}
