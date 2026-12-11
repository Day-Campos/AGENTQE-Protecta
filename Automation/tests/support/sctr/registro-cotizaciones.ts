import fs from 'fs';
import path from 'path';

/**
 * Registro acumulado de las cotizaciones reales creadas en el ambiente (Q44: quedan como data de prueba, sin limpieza).
 * Archivo: reports/sctr/cotizaciones-creadas.csv (no se versiona). También se adjunta al reporte de cada escenario.
 */
const RUTA = path.resolve(__dirname, '../../../reports/sctr/cotizaciones-creadas.csv');

export type CotizacionCreada = { caso: string; fila: number; producto: string; numero: string };

export function registrarCotizaciones(ambiente: string, cotizaciones: CotizacionCreada[]): string {
    const fecha = new Date().toISOString();
    if (!cotizaciones.length) return '';
    fs.mkdirSync(path.dirname(RUTA), { recursive: true });
    if (!fs.existsSync(RUTA)) fs.writeFileSync(RUTA, 'fecha_hora;ambiente;caso;fila;producto;numero_cotizacion\n');
    const lineas = cotizaciones.map((c) => [fecha, ambiente, c.caso, c.fila, c.producto, c.numero].join(';')).join('\n') + '\n';
    fs.appendFileSync(RUTA, lineas);
    return lineas;
}
