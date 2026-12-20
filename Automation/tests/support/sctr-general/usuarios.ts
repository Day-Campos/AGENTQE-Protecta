import { credencialesSctr } from '../environment';

/** "Comercial EPS" → "COMERCIAL_EPS" (mayúsculas, sin tildes, espacios como guion bajo). */
export function claveUsuario(nombre: string): string {
    return nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

/**
 * Credenciales del usuario de la columna "Usuario" del Excel, desde SCTR_USER_<CLAVE> / SCTR_PASS_<CLAVE> del .env.<ambiente>.
 * Sin nombre en la fila se usa el par por defecto SCTR_USER / SCTR_PASS. Nunca se imprimen.
 */
export function credencialesDeUsuario(nombre: string): { usuario: string; contrasena: string } {
    if (!nombre.trim()) return credencialesSctr();
    const clave = claveUsuario(nombre);
    const usuario = process.env[`SCTR_USER_${clave}`];
    const contrasena = process.env[`SCTR_PASS_${clave}`];
    if (!usuario || !contrasena) {
        throw new Error(`Faltan SCTR_USER_${clave} y/o SCTR_PASS_${clave} en el .env del ambiente para el usuario "${nombre}"`);
    }
    return { usuario, contrasena };
}
