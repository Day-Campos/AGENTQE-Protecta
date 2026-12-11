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

    // ---------- Validaciones ----------
    async validarSesionIniciada() {
        await expect(this.botonCerrarSesion()).toBeVisible();
    }
}
