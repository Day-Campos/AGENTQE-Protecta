import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

export type NombreAmbiente = 'qa' | 'staging' | 'no-core';

const raiz = path.resolve(__dirname, '../..');
const nombreAmbiente = (process.env.ENV as NombreAmbiente) || 'qa'; // mismo valor por defecto que scripts/run-sctr-general.js

// Un solo archivo (.env.qa) puede contener los tres ambientes. Si existe .env.<ambiente> se usa ese;
// si no, se usa .env.qa.
const archivoAmbiente = [`.env.${nombreAmbiente}`, '.env.qa']
    .map((f) => path.resolve(raiz, f))
    .find((f) => fs.existsSync(f));
if (archivoAmbiente) dotenv.config({ path: archivoAmbiente, quiet: true });
dotenv.config({ path: path.resolve(raiz, '.env'), override: false, quiet: true });

// Las variables con sufijo del ambiente (p. ej. BASE_URL__STAGING, SCTR_USER_COMERCIAL__NO_CORE)
// reemplazan a las normales (BASE_URL, SCTR_USER_COMERCIAL). El ambiente "qa" usa las normales.
const sufijo = `__${nombreAmbiente.toUpperCase().replace(/-/g, '_')}`;
for (const clave of Object.keys(process.env)) {
    if (clave.endsWith(sufijo)) process.env[clave.slice(0, -sufijo.length)] = process.env[clave];
}

function requerirVariable(nombre: string): string {
    const valor = process.env[nombre];
    if (!valor) {
        throw new Error(
            `Falta la variable de entorno "${nombre}" para el ambiente "${nombreAmbiente}". ` +
            `Defínela en .env.qa (si es de otro ambiente, con el sufijo ${sufijo}).`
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
