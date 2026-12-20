import dotenv from 'dotenv';
import path from 'path';

export type NombreAmbiente = 'qa' | 'staging' | 'no-core';

const raiz = path.resolve(__dirname, '../..');
const nombreAmbiente = (process.env.ENV as NombreAmbiente) || 'qa'; // mismo valor por defecto que scripts/run-sctr-general.js

dotenv.config({ path: path.resolve(raiz, `.env.${nombreAmbiente}`), quiet: true });
dotenv.config({ path: path.resolve(raiz, '.env'), override: false, quiet: true });

function requerirVariable(nombre: string): string {
    const valor = process.env[nombre];
    if (!valor) {
        throw new Error(
            `Falta la variable de entorno "${nombre}" para el ambiente "${nombreAmbiente}". ` +
            `Revisa el archivo .env.${nombreAmbiente}.`
        );
    }
    return valor;
}

export const environment = {
    nombre: nombreAmbiente,
    baseUrl: requerirVariable('BASE_URL'),
    // Opcional (D-1 de SCTR-1): solo lo usa DatabaseDataProvider; si falta, el proveedor falla al usarse, no al cargar.
    dbPath: process.env.DB_PATH ?? '',
    // Opcional: solo lo usan los escenarios @api (skill automation-api).
    apiBaseUrl: process.env.API_BASE_URL ?? '',
    // Opcional: tiempo de espera de la cotización SCTR en ms (REQ-11.8).
    sctrTimeoutMs: Number(process.env.SCTR_TIMEOUT_MS) || 60_000,
};

/**
 * Credenciales del usuario comercial SCTR (REQ-1.2). Se leen solo al usarse, para que los escenarios
 * de otras HU no exijan estas variables. Nunca se imprimen ni se adjuntan al reporte.
 */
export function credencialesSctr(): { usuario: string; contrasena: string } {
    return { usuario: requerirVariable('SCTR_USER'), contrasena: requerirVariable('SCTR_PASS') };
}
