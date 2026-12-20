import { Page, expect } from '@playwright/test';
import { BasePage } from './base.page';

/** Menú lateral de la extranet (tras el login): PRODUCTOS > SCTR > Cotización > Cotizar. */
export class SctrMenuPage extends BasePage {
    constructor(page: Page) {
        super(page);
    }

    // ---------- Localizadores ----------
    private opcion(nombre: string) { return this.page.getByRole('listitem').getByRole('button', { name: nombre, exact: true }); }
    private botonCerrarSesion() { return this.page.getByRole('button', { name: 'Cerrar sesión' }); }

    // ---------- Navegación ----------
    /** Abre SCTR > Cotización > Cotizar. Si ya está en el cotizador, recarga para empezar con el formulario vacío (la sesión se mantiene). */
    async irACotizar() {
        if (/\/sctr\/cotizador/.test(this.page.url())) {
            await this.page.reload();
            return;
        }
        if (!(await this.opcion('Cotizar').isVisible())) {
            if (!(await this.opcion('Cotización').isVisible())) await this.opcion('SCTR').click();
            await this.opcion('Cotización').click();
        }
        await this.opcion('Cotizar').click();
        await expect(this.page).toHaveURL(/\/sctr\/cotizador/);
    }

    /** Abre SCTR > <grupo> > <opción> (los grupos del menú se colapsan entre sí). */
    private async abrirSubmenu(grupo: string, nombre: string) {
        if (!(await this.opcion(nombre).isVisible())) {
            if (!(await this.opcion(grupo).isVisible())) await this.opcion('SCTR').click();
            await this.opcion(grupo).click();
        }
        await this.opcion(nombre).click();
    }

    /** Póliza > Emisión (/sctr/poliza/emitir). Si ya está ahí, recarga para empezar con el formulario vacío. */
    async irAEmitir() {
        if (/\/sctr\/poliza\/emitir/.test(this.page.url())) {
            await this.page.reload();
            return;
        }
        await this.abrirSubmenu('Póliza', 'Emisión');
        await expect(this.page).toHaveURL(/\/sctr\/poliza\/emitir/);
    }

    /** Cotización > Consulta de Cotización (/sctr/consulta-cotizacion). */
    async irAConsultaCotizacion() {
        if (/\/sctr\/consulta-cotizacion/.test(this.page.url())) {
            await this.page.reload();
            return;
        }
        await this.abrirSubmenu('Cotización', 'Consulta de Cotización');
        await expect(this.page).toHaveURL(/\/sctr\/consulta-cotizacion/);
    }

    // ---------- Validaciones ----------
    async validarSesionIniciada() {
        await expect(this.botonCerrarSesion()).toBeVisible();
    }
}
