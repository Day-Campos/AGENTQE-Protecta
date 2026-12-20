import { leerHojaXlsx } from './xlsx.reader';
import { escribirXlsx } from './xlsx.writer';

/**
 * Excel de Cotización SCTR (SCTR-1, Q13/T-44): plantilla docs/SCTR-General.xlsx, hoja "Cotización",
 * encabezado en la fila 4 y datos desde la fila 5. Las categorías ocupan dos columnas combinadas
 * (cantidad de trabajadores y monto de planilla). "Actividad a Realizar" y "Sub-Actividades" se ignoran (Q40).
 */
export const HOJA_COTIZACION = 'Cotización';
const FILA_ENCABEZADO = 4; // 1-based
const CATEGORIAS = ['Administrativo', 'Obrero', 'Obrero Alto Riesgo'] as const;
export type Categoria = typeof CATEGORIAS[number];

export type FilaCotizacionSctr = {
    indice: number;
    nro: string;
    tipoDocumento: string;
    nroDocumento: string;
    oficina: string;
    propuestaPension: string;
    propuestaSalud: string;
    productos: string;
    trabajosEnMina: string;
    tipoTasa: string;
    tarifarioPension: string;
    tarifarioSalud: string;
    categorias: Record<Categoria, { trabajadores: string; planilla: string }>;
    primaMS: string;
    primaMP: string;
};

/** Columnas de la plantilla (fila 4), en el orden de docs/SCTR-General.xlsx. */
const ENCABEZADO_PLANTILLA = [
    'Nro', 'Tipo Documento', 'Nro Documento', 'Oficina', 'Propuesta Pension', 'Propuesta Salud', 'Productos',
    'Trabajos en Mina', 'Actividad a Realizar', 'Sub-Actividades', 'Tipo de Tasa', 'Tarifario Pension', 'Tarifario Salud',
    'Administrativo', '', 'Obrero', '', 'Obrero Alto Riesgo', '', 'Prima MS', 'Prima MP',
];
const OBLIGATORIAS = ENCABEZADO_PLANTILLA.filter((c) => c && !['Nro', 'Actividad a Realizar', 'Sub-Actividades', 'Tarifario Pension', 'Tarifario Salud'].includes(c));

export function normalizarTexto(s: string): string {
    return (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Lee y valida el Excel (REQ-2). Lanza error si es inaccesible, no es xlsx, no tiene la hoja "Cotización"
 * o su encabezado no coincide con la plantilla. Devuelve [] si no hay filas de datos ("Sin datos").
 */
export function leerExcelCotizacionSctr(ruta: string): FilaCotizacionSctr[] {
    const filas = leerHojaXlsx(ruta, HOJA_COTIZACION);
    const encabezado = (filas[FILA_ENCABEZADO - 1] ?? []).map(normalizarTexto);
    const columna = (nombre: string) => encabezado.indexOf(normalizarTexto(nombre));
    const faltantes = OBLIGATORIAS.filter((c) => columna(c) < 0);
    if (faltantes.length) {
        throw new Error(`Estructura del Excel distinta a la definida: faltan las columnas ${faltantes.join(', ')} en la fila ${FILA_ENCABEZADO}`);
    }
    const valor = (fila: string[], nombre: string, desplazamiento = 0) => (fila[columna(nombre) + desplazamiento] ?? '').trim();

    const resultado: FilaCotizacionSctr[] = [];
    filas.slice(FILA_ENCABEZADO).forEach((fila) => {
        if (!fila || fila.every((v, i) => i === columna('Nro') || !v)) return; // fila vacía (solo "Nro" o nada)
        const categorias = Object.fromEntries(CATEGORIAS.map((c) => [c, {
            trabajadores: valor(fila, c),
            planilla: valor(fila, c, 1),
        }])) as FilaCotizacionSctr['categorias'];
        resultado.push({
            indice: resultado.length + 1,
            nro: valor(fila, 'Nro'),
            tipoDocumento: valor(fila, 'Tipo Documento'),
            nroDocumento: valor(fila, 'Nro Documento'),
            oficina: valor(fila, 'Oficina'),
            propuestaPension: valor(fila, 'Propuesta Pension'),
            propuestaSalud: valor(fila, 'Propuesta Salud'),
            productos: valor(fila, 'Productos'),
            trabajosEnMina: valor(fila, 'Trabajos en Mina'),
            tipoTasa: valor(fila, 'Tipo de Tasa'),
            tarifarioPension: valor(fila, 'Tarifario Pension'),
            tarifarioSalud: valor(fila, 'Tarifario Salud'),
            categorias,
            primaMS: valor(fila, 'Prima MS'),
            primaMP: valor(fila, 'Prima MP'),
        });
    });
    return resultado;
}

/**
 * Crea un Excel de prueba con la estructura de la plantilla (filas 1 a 4 iguales) y las filas indicadas.
 * Cada fila es un mapa "nombre de columna" → valor; las categorías usan "<Categoría> Trabajadores" y
 * "<Categoría> Planilla". "(vacía)" o "" dejan la celda vacía.
 */
export function crearExcelCotizacionSctr(ruta: string, filas: Array<Record<string, string>>): void {
    const vacio = (v?: string) => (!v || /^\(vac[ií]a\)$/i.test(v.trim()) ? '' : v);
    const datos = filas.map((f, i) => {
        const celda = (nombre: string) => vacio(f[nombre]);
        return [
            celda('Nro') || `C${i + 1}`, celda('Tipo Documento'), celda('Nro Documento'), celda('Oficina'),
            celda('Propuesta Pension'), celda('Propuesta Salud'), celda('Productos'), celda('Trabajos en Mina'),
            celda('Actividad a Realizar'), celda('Sub-Actividades'), celda('Tipo de Tasa'), celda('Tarifario Pension'),
            celda('Tarifario Salud'),
            ...CATEGORIAS.flatMap((c) => [celda(`${c} Trabajadores`), celda(`${c} Planilla`)]),
            celda('Prima MS'), celda('Prima MP'),
        ];
    });
    escribirXlsx(ruta, [{
        nombre: HOJA_COTIZACION,
        filas: [
            ['', 'Proceso Cotizacion SCTR'],
            ['', 'COTIZACION'],
            ['', 'Datos Contratante', '', 'Brokers', '', '', 'Datos Cotizacion', '', '', '', '', '', '', 'Cotizador'],
            ENCABEZADO_PLANTILLA,
            ...datos,
        ],
        combinadas: ['B1:U1', 'B2:U2', 'B3:C3', 'D3:F3', 'G3:M3', 'N3:U3', 'N4:O4', 'P4:Q4', 'R4:S4'],
    }]);
}
