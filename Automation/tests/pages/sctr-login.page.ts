import { Page, expect } from '@playwright/test';
import { BasePage } from './base.page';
import { environment } from '../support/environment';

/** Login de la extranet Protecta (/extranet/login). Tiene reCAPTCHA invisible; no requiere interacción. */
export class SctrLoginPage extends BasePage {
    constructor(page: Page) {
        super(page);
    }

    // ---------- Localizadores ----------
    private campoUsuario() { return this.page.getByRole('textbox', { name: 'Usuario' }); }
    private campoContrasena() { return this.page.getByRole('textbox', { name: 'Contraseña' }); }
    private botonIngresar() { return this.page.getByRole('button', { name: 'Ingresar' }); }
    private mensajeError() { return this.page.locator('small.alert-danger'); }

    // ---------- Navegación ----------
    /** BASE_URL puede ser la URL del login o la raíz de la extranet. */
    urlLogin(): string {
        const base = environment.baseUrl.replace(/\/+$/, '');
        return /\/login$/.test(base) ? base : `${base}/login`;
    }

    async abrir() {
        await this.ir(this.urlLogin());
        await expect(this.campoUsuario()).toBeVisible();
        // reCAPTCHA invisible: si se pulsa "Ingresar" antes de que cargue, la app rechaza credenciales válidas
        // ("No hemos podido validar tus credenciales"). Se observó con el ambiente lento (2026-12-11).
        await this.page.waitForFunction(() => {
            const g = (window as unknown as { grecaptcha?: { execute?: unknown } }).grecaptcha;
            return typeof g?.execute === 'function';
        }, null, { timeout: 30_000 }).catch(() => undefined);
        await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
    }

    // ---------- Acciones ----------
    async ingresarCredenciales(usuario: string, contrasena: string) {
        await this.campoUsuario().fill(usuario);
        await this.campoContrasena().fill(contrasena);
        await this.botonIngresar().click();
    }

    /** Espera el desenlace del login: 'ok' si sale de /login, 'error' si la app muestra el mensaje de error. */
    async esperarResultado(timeout: number): Promise<'ok' | 'error'> {
        const ok = this.page.waitForURL((u) => !/\/login\/?$/.test(u.pathname), { timeout })
            .then(() => 'ok' as const, () => null);
        const error = this.mensajeError().waitFor({ state: 'visible', timeout })
            .then(() => 'error' as const, () => null);
        const primero = await Promise.race([ok, error]);
        const resultado = primero ?? (await Promise.all([ok, error])).find((r) => r !== null);
        if (!resultado) throw new Error(`El login no terminó en ${timeout} ms: no salió de /login ni mostró un mensaje de error`);
        return resultado;
    }

    async textoMensajeError(): Promise<string> {
        return (await this.mensajeError().isVisible()) ? (await this.mensajeError().innerText()).trim() : '';
    }

    // ---------- Validaciones ----------
    async validarMensajeErrorVisible() {
        await expect(this.page).toHaveURL(/\/login\/?$/);
        await expect(this.mensajeError()).toBeVisible();
        await expect(this.mensajeError()).not.toHaveText(/^\s*$/);
    }
}
