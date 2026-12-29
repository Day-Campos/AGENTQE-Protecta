import fs from 'fs';
import path from 'path';
import type { TestInfo } from '@playwright/test';
import { leerCasosProceso, HojaProceso, HOJA_ANULACION } from './data/sctr-procesos.excel';

/**
 * Reporte HTML/PDF (pdf-report-kit) de un proceso SCTR (Inclusión, Exclusión, Neteo, Renovación) con TODOS sus casos:
 * los "Generar …" (reports/procesos/<clave>-lote) y las validaciones (reports/procesos/<clave>-validaciones).
 * Se arma desde los resultados.json y las capturas guardadas, así sale completo al terminar el lote, las validaciones
 * o con `npm run sctr:reporte:<clave>` (sin volver a ejecutar nada en la aplicación).
 *   - cada captura se adjunta con el prefijo "<nro> - " para que el reporte la ponga en la fila de su caso;
 *   - "Reporte de ejecución SCTR General" (JSON con una fila por caso) hace que el reporter muestre un caso por fila.
 * Casos sin resultado salen como "No ejecutado".
 */
const NOMBRE_REPORTE = 'Reporte de ejecución SCTR General';
export type ClaveProceso = 'inclusion' | 'exclusion' | 'neteo' | 'renovacion' | 'anulacion';
export const HOJA_DE: Record<ClaveProceso, HojaProceso | typeof HOJA_ANULACION> = { inclusion: 'Inclusión', exclusion: 'Exclusión', neteo: 'Neteo', renovacion: 'Renovación', anulacion: 'Anulación' };
const PROCESOS = path.resolve(__dirname, '../../reports/procesos');

type Resultado = Record<string, unknown> & { resultado?: string; constancia?: string; detalle?: string; error?: string; hora?: string; inicio?: string; fin?: string; mensajes?: string[] };

function leerResultados(carpeta: string): Record<string, Resultado> {
    const f = path.join(carpeta, 'resultados.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
}

/** Adjunta capturas y filas de todos los casos del proceso. Llamar al final del test (en un finally). */
export async function adjuntarReporteProceso(testInfo: TestInfo, clave: ClaveProceso): Promise<void> {
    const hoja = HOJA_DE[clave];
    const carpetas = { lote: path.join(PROCESOS, `${clave}-lote`), validaciones: path.join(PROCESOS, `${clave}-validaciones`) };
    const lote = leerResultados(carpetas.lote);
    const validaciones = leerResultados(carpetas.validaciones);
    const filas = [];
    for (const c of leerCasosProceso(hoja)) {
        const esGenerar = /^\s*(generar|anulaci)/i.test(c.nombre);
        const carpeta = esGenerar ? carpetas.lote : carpetas.validaciones;
        const r = (esGenerar ? lote : validaciones)[c.nro];
        const nombreCaso = `${c.nro} · ${c.nombre}${c.poliza ? ` · póliza ${c.poliza}` : ''}`;
        if (!r) {
            filas.push({ nro: c.nro, nombreCaso, veredicto: 'No ejecutado', omitida: 'No ejecutado (sin resultado guardado)', filaExcel: c.filaExcel });
            continue;
        }
        for (const f of capturasDe(carpeta, c.nro, r)) await adjuntar(testInfo, c.nro, f);
        filas.push({ nro: c.nro, nombreCaso, filaExcel: c.filaExcel, ...(esGenerar ? filaGenerar(r) : filaValidacion(r)) });
    }
    await testInfo.attach(NOMBRE_REPORTE, { body: JSON.stringify({ filas, erroresDeSesion: [] }, null, 2), contentType: 'application/json' });
}

function filaGenerar(r: Resultado) {
    if (r.resultado === 'Validación') return { veredicto: 'Validación', detalle: `Mensaje de la aplicación: ${r.mensaje ?? '-'}` };
    if (r.resultado === 'Simulado') return { veredicto: 'Validación', detalle: `Simulación (no anuló): ${r.detalle ?? ''}` };
    const exito = r.resultado === 'Éxito';
    return {
        veredicto: exito ? 'Éxito' : 'Fallo',
        detalle: exito ? (r.constancia ? `Constancia N° ${r.constancia}` : 'Sin constancia') : `Fallo: ${r.detalle ?? '-'}`,
    };
}

function filaValidacion(r: Resultado) {
    if (r.error) return { veredicto: 'Fallo', detalle: `Fallo: ${r.error}` };
    const partes = [
        ...(r.mensajes ?? []).map((m) => `Mensaje: ${m}`),
        ...['trama', 'desde', 'rango', 'validacion'].filter((k) => r[k] !== undefined).map((k) => `${k}: ${resumen(r[k])}`),
    ];
    return { veredicto: 'Validación', detalle: partes.join(' · ').slice(0, 1500) || 'Validación ejecutada' };
}

const resumen = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v)).replace(/\s+/g, ' ').slice(0, 400);

/** Capturas del caso; si el resultado guarda inicio/fin, solo las de esa última ejecución. */
function capturasDe(carpeta: string, nro: string, r: Resultado): string[] {
    if (!fs.existsSync(carpeta)) return [];
    const desde = r.inicio ? Date.parse(r.inicio) - 2_000 : 0;
    const hasta = r.fin ? Date.parse(r.fin) + 60_000 : Infinity;
    return fs.readdirSync(carpeta)
        .filter((n) => n.startsWith(`${nro}-`) && n.endsWith('.png'))
        .map((n) => ({ archivo: path.join(carpeta, n), mtime: fs.statSync(path.join(carpeta, n)).mtimeMs }))
        .filter((x) => x.mtime >= desde && x.mtime <= hasta)
        .sort((a, b) => a.mtime - b.mtime)
        .map((x) => x.archivo);
}

const NOMBRES: Array<[RegExp, string]> = [
    [/-trama-validada$/, 'Trama validada'],
    [/-tras-(\d+)-(.+)$/, 'Tras pulsar $2 ($1)'],
    [/-resultado$/, 'Resultado: constancia'],
    [/-fallo-(\d+)$/, 'Fallo (intento $1)'],
    [/-fallo$/, 'Fallo'],
    [/-cargando$/, 'Plataforma cargando'],
    [/-error$/, 'Mensaje de error de la aplicación'],
    [/-sin-constancia$/, 'Sin mensaje de constancia'],
    [/-busqueda$/, 'Búsqueda de la póliza'],
    [/-antes-de-procesar$/, 'Formulario antes de PROCESAR'],
    [/-mensaje-(\d+)$/, 'Mensaje de la aplicación ($1)'],
    [/-sin-confirmacion$/, 'Sin confirmación de la anulación'],
    [/-error-apertura$/, 'Mensaje al abrir ANULAR'],
    [/-formulario$/, 'Formulario'],
    [/-validacion$/, 'Validación'],
];

async function adjuntar(testInfo: TestInfo, nro: string, archivo: string) {
    const base = path.basename(archivo, '.png');
    let nombre = base.slice(nro.length + 1);
    for (const [re, txt] of NOMBRES) if (re.test(base)) { nombre = base.replace(new RegExp(`^.*${re.source}`), txt); break; }
    await testInfo.attach(`${nro} - ${nombre}`, { path: archivo, contentType: 'image/png' });
}
