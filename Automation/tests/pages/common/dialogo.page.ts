import { Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';

/** Diálogo modal de la extranet (SweetAlert, role="dialog"): confirmaciones, avisos y número de cotización. */
export class DialogoPage extends BasePage {
    constructor(page: Page) {
        super(page);
    }

    // ---------- Localizadores ----------
    private dialogo() { return this.page.getByRole('dialog'); }
    private boton(nombre: string) { return this.dialogo().getByRole('button', { name: nombre, exact: true }); }

    // ---------- Acciones ----------
    async estaVisible(): Promise<boolean> {
        return this.dialogo().isVisible();
    }

    /** Espera a que aparezca un diálogo; devuelve false si no aparece en el tiempo indicado. */
    async esperar(timeout: number): Promise<boolean> {
        return this.dialogo().waitFor({ state: 'visible', timeout }).then(() => true, () => false);
    }

    async texto(): Promise<string> {
        return (await this.dialogo().innerText()).replace(/\s+/g, ' ').trim();
    }

    /** Pulsa un botón del diálogo. Con `esperarCierre` espera a que el diálogo desaparezca. */
    async pulsar(nombre: string, esperarCierre = true) {
        await this.boton(nombre).click();
        if (esperarCierre) await expect(this.dialogo()).toBeHidden();
    }

    /** Espera un diálogo visible cuyo texto ya no coincida con `anterior` (p. ej. de la confirmación al resultado). */
    async esperarOtroMensaje(anterior: RegExp, timeout: number): Promise<boolean> {
        return expect.poll(async () => {
            if (!(await this.dialogo().isVisible())) return false;
            return !anterior.test(await this.texto());
        }, { timeout }).toBe(true).then(() => true, () => false);
    }

    /** Cierra el diálogo con su primer botón visible (OK / Aceptar / Cerrar) o con Escape. */
    async cerrar() {
        const botones = this.dialogo().getByRole('button');
        if (await botones.count()) await botones.first().click();
        else await this.page.keyboard.press('Escape');
        await expect(this.dialogo()).toBeHidden();
    }

    async tieneBoton(nombre: string): Promise<boolean> {
        return this.boton(nombre).isVisible();
    }

    // ---------- Validaciones ----------
    async validarTexto(texto: RegExp) {
        await expect(this.dialogo()).toContainText(texto);
    }
}
