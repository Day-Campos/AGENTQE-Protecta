import path from 'path';
import { celdasNaranjas, leerHojaXlsx } from './xlsx.reader';
import { escribirCeldasXlsx, nombreColumna } from './xlsx.editor';
import { FilaCotizacionSctr, HOJA_COTIZACION, normalizarTexto } from './cotizacion-sctr.excel';

/**
 * Excel SCTR-General (testcases/SCTR-General.xlsx): hoja "Cotización" y hoja "Emisión", encabezado en la fila 4 y
 * datos desde la fila 5. Reutiliza el tipo de fila de la cotización SCTR-1 (el flujo que ya funciona) y agrega
 * Usuario, Genera Cotizacion y Nro Cotizacion. Las columnas se buscan por nombre, no por posición.
 */
export const HOJA_EMISION = 'Emisión';
const FILA_ENCABEZADO = 4; // 1-based
const CATEGORIAS = ['Administrativo', 'Obrero', 'Obrero Alto Riesgo'] as const;

export const RUTA_SCTR_GENERAL = process.env.SCTR_GENERAL_XLSX
    ? path.resolve(process.env.SCTR_GENERAL_XLSX)
    : path.resolve(__dirname, '../../../../testcases/SCTR-General.xlsx');

export type FilaGeneralCotizacion = FilaCotizacionSctr & {
    /** Fila del Excel (1-based) para escribir el resultado de vuelta. */
    filaExcel: number;
    usuario: string;
    /** Columna "Nombre del Caso": nombre real del CP, se usa como título en el reporte. */
    nombreCaso: string;
    /** Segundo par "Propuesta Salud/Pension": valor de la columna Propuesta (%) de las tablas SCTR (se habilita tras Calcular). */
    propuestaPrimaSalud: string;
    propuestaPrimaPension: string;
    /** false cuando "Genera Cotizacion" = NO: caso de validación, no debe crear cotización. */
    generaCotizacion: boolean;
    tipoPrueba: string;
    resultadoEsperado: string;
    nroCotizacion: string;
    /** Celda "Nro Cotizacion" pintada de naranja: esa cotización NO se copia a la hoja Emisión (p. ej. derivadas a técnica). */
    nroCotizacionNaranja: boolean;
    /** Filas "EX-xxx": cotizaciones que solo abastecen la emisión; no van al reporte HTML/PDF. */
    soloParaEmision: boolean;
};

/** "EX-001", "ex 02"… (sin importar mayúsculas): cotizaciones auxiliares para emisión. */
export const esFilaExtra = (nro: string) => /^ex[\s-]?\d+/i.test(nro.trim());

export type FilaGeneralEmision = {
    filaExcel: number;
    nro: string;
    nombreCaso: string;
    nroCotizacion: string;
    /** false = "Genera Emision" NO: la póliza no se emite (cash/transferencia); se verifica el estado de la cotización. */
    generaEmision: boolean;
    /** Mensual | Bimestral | Trimestral | Semestral | Anual */
    tipoRenovacion: string;
    facturacionAnticipada: boolean;
    facturacionAcumulada: boolean;
    facturacionMixta: boolean;
    polizaSalud: string;
    polizaPension: string;
    /** Crédito (= Directo) | Cash | Transferencia | vacío (se emite sin medio de pago). */
    formaPago: string;
    tipoPrueba: string;
    resultadoEsperado: string;
    /** Usuario con el que se emite: columna "Usuario" de Emisión si existe; si no, el de la cotización de origen; si no, "Comercial". */
    usuario: string;
};

function columnas(filas: string[][], hoja: string) {
    const encabezado = (filas[FILA_ENCABEZADO - 1] ?? []).map(normalizarTexto);
    if (!encabezado.some(Boolean)) throw new Error(`La hoja "${hoja}" no tiene encabezado en la fila ${FILA_ENCABEZADO}`);
    const indice = (nombre: string) => encabezado.indexOf(normalizarTexto(nombre));
    /** El Excel repite "Propuesta Salud/Pension": ocurrencia 0 = broker (gasto por asesoría), 1 = Propuesta (%) de las tablas SCTR. */
    const ocurrencia = (fila: string[], nombre: string, n: number) => {
        const buscado = normalizarTexto(nombre);
        const columnas = encabezado.map((e, j) => (e === buscado ? j : -1)).filter((j) => j >= 0);
        return columnas[n] === undefined ? '' : (fila[columnas[n]] ?? '').trim();
    };
    return { indice, ocurrencia, valor: (fila: string[], nombre: string, desplazamiento = 0) => (fila[indice(nombre) + desplazamiento] ?? '').trim() };
}

/** "NO" (sin importar mayúsculas ni tildes) no genera; vacío o SI sí genera. */
const genera = (v: string) => normalizarTexto(v) !== 'no';

export function leerCotizacionGeneral(ruta = RUTA_SCTR_GENERAL): FilaGeneralCotizacion[] {
    const filas = leerHojaXlsx(ruta, HOJA_COTIZACION);
    const c = columnas(filas, HOJA_COTIZACION);
    const faltantes = ['Nro', 'Productos', 'Genera Cotizacion', 'Nro Cotizacion'].filter((n) => c.indice(n) < 0);
    if (faltantes.length) throw new Error(`Estructura del Excel distinta a la definida: faltan las columnas ${faltantes.join(', ')} en la hoja "${HOJA_COTIZACION}"`);
    const resultado: FilaGeneralCotizacion[] = [];
    const naranjas = celdasNaranjas(ruta, HOJA_COTIZACION);
    const colNro = nombreColumna(c.indice('Nro Cotizacion'));
    filas.forEach((fila, i) => {
        if (i < FILA_ENCABEZADO || !fila || fila.every((v, j) => j === c.indice('Nro') || !v)) return;
        resultado.push({
            indice: resultado.length + 1,
            filaExcel: i + 1,
            nro: c.valor(fila, 'Nro'),
            nombreCaso: c.valor(fila, 'Nombre del Caso'),
            tipoDocumento: c.valor(fila, 'Tipo Documento'),
            nroDocumento: c.valor(fila, 'Nro Documento'),
            oficina: c.valor(fila, 'Oficina'),
            propuestaPension: c.ocurrencia(fila, 'Propuesta Pension', 0),
            propuestaPrimaPension: c.ocurrencia(fila, 'Propuesta Pension', 1),
            propuestaSalud: c.ocurrencia(fila, 'Propuesta Salud', 0),
            propuestaPrimaSalud: c.ocurrencia(fila, 'Propuesta Salud', 1),
            productos: c.valor(fila, 'Productos'),
            trabajosEnMina: c.valor(fila, 'Trabajos en Mina'),
            tipoTasa: c.valor(fila, 'Tipo de Tasa'),
            tarifarioPension: c.valor(fila, 'Tarifario Pension'),
            tarifarioSalud: c.valor(fila, 'Tarifario Salud'),
            categorias: Object.fromEntries(CATEGORIAS.map((k) => [k, { trabajadores: c.valor(fila, k), planilla: c.valor(fila, k, 1) }])) as FilaCotizacionSctr['categorias'],
            primaMS: c.valor(fila, 'Prima MS'),
            primaMP: c.valor(fila, 'Prima MP'),
            usuario: c.valor(fila, 'Usuario'),
            generaCotizacion: genera(c.valor(fila, 'Genera Cotizacion')),
            tipoPrueba: c.valor(fila, 'Tipo de prueba'),
            resultadoEsperado: c.valor(fila, 'Resultado esperado'),
            nroCotizacion: c.valor(fila, 'Nro Cotizacion'),
            nroCotizacionNaranja: naranjas.has(`${colNro}${i + 1}`),
            soloParaEmision: esFilaExtra(c.valor(fila, 'Nro')),
        });
    });
    return resultado;
}

/** "SI" (sin importar mayúsculas ni tildes) marca la casilla; vacío o cualquier otra cosa no. */
const esSi = (v: string) => normalizarTexto(v) === 'si';

/** Lectura de la hoja Emisión. El usuario de cada fila se completa con el de la cotización de origen (ver resolverUsuariosEmision). */
export function leerEmisionGeneral(ruta = RUTA_SCTR_GENERAL): FilaGeneralEmision[] {
    const filas = leerHojaXlsx(ruta, HOJA_EMISION);
    const c = columnas(filas, HOJA_EMISION);
    const faltantes = ['Nro', 'Nro Cotizacion', 'Genera Emision', 'Tipo Renovacion', 'Forma de Pago'].filter((n) => c.indice(n) < 0);
    if (faltantes.length) throw new Error(`Estructura del Excel distinta a la definida: faltan las columnas ${faltantes.join(', ')} en la hoja "${HOJA_EMISION}"`);
    const resultado: FilaGeneralEmision[] = [];
    filas.forEach((fila, i) => {
        if (i < FILA_ENCABEZADO || !fila || fila.every((v, j) => j === c.indice('Nro') || !v)) return;
        resultado.push({
            filaExcel: i + 1,
            nro: c.valor(fila, 'Nro'),
            nombreCaso: c.valor(fila, 'Nombre Caso'),
            nroCotizacion: c.valor(fila, 'Nro Cotizacion'),
            generaEmision: genera(c.valor(fila, 'Genera Emision')),
            tipoRenovacion: c.valor(fila, 'Tipo Renovacion'),
            facturacionAnticipada: esSi(c.valor(fila, 'Facturacion anticipada')),
            facturacionAcumulada: esSi(c.valor(fila, 'Facturacion acumulada')),
            facturacionMixta: esSi(c.valor(fila, 'Facturacion mixta')),
            polizaSalud: c.valor(fila, 'Nro Poliza Salud'),
            polizaPension: c.valor(fila, 'Nro Poliza Pension'),
            formaPago: c.valor(fila, 'Forma de Pago'),
            tipoPrueba: c.valor(fila, 'Tipo de prueba'),
            resultadoEsperado: c.valor(fila, 'Resultado esperado'),
            usuario: c.valor(fila, 'Usuario'),
        });
    });
    return resultado;
}

/**
 * Cotizaciones que abastecen la emisión, EN EL ORDEN del Excel: filas que generan cotización, con número y sin la celda
 * "Nro Cotizacion" pintada de naranja.
 */
export function cotizacionesParaEmision(cotizaciones: FilaGeneralCotizacion[]): FilaGeneralCotizacion[] {
    return cotizaciones.filter((f) => f.generaCotizacion && f.nroCotizacion && !f.nroCotizacionNaranja);
}

/** Todas las emisiones se hacen con el usuario Comercial (salvo que la hoja Emisión traiga una columna Usuario). */
export function resolverUsuariosEmision(emision: FilaGeneralEmision[], _cotizaciones?: FilaGeneralCotizacion[]): FilaGeneralEmision[] {
    return emision.map((e) => ({ ...e, usuario: e.usuario || 'Comercial' }));
}

function columnaDe(ruta: string, hoja: string, nombre: string): number {
    const encabezado = (leerHojaXlsx(ruta, hoja)[FILA_ENCABEZADO - 1] ?? []).map(normalizarTexto);
    const columna = encabezado.indexOf(normalizarTexto(nombre));
    if (columna < 0) throw new Error(`El Excel no tiene la columna "${nombre}" en la hoja ${hoja}`);
    return columna;
}

/** Escribe el número de cotización obtenido en la columna "Nro Cotizacion" de la fila indicada (conserva el resto del libro). */
export function escribirNroCotizacion(fila: number, numero: string, ruta = RUTA_SCTR_GENERAL): void {
    escribirCeldasXlsx(ruta, HOJA_COTIZACION, [{ fila, columna: columnaDe(ruta, HOJA_COTIZACION, 'Nro Cotizacion'), valor: numero }]);
}

/** Números de cotización cuya celda en Cotización está pintada de naranja: no se usan en emisión. */
export function cotizacionesNaranjas(ruta = RUTA_SCTR_GENERAL): Set<string> {
    return new Set(leerCotizacionGeneral(ruta).filter((f) => f.nroCotizacionNaranja && f.nroCotizacion).map((f) => f.nroCotizacion));
}

/**
 * Copia a la hoja Emisión los números de las cotizaciones recién creadas (las naranjas no se copian). Cada número nuevo va a la
 * siguiente fila de Emisión con "Nro Cotizacion" vacío, en el orden del Excel (EX-001→CP-073 …); un número que ya está en Emisión no se repite.
 * Devuelve las filas escritas. Se llama tras ejecutar Cotización: relee el Excel, así incluye lo que acaba de escribirse.
 */
export function propagarCotizacionesAEmision(nrosFilasCotizacion: number[], ruta = RUTA_SCTR_GENERAL): Array<{ emisionFila: number; nro: string; nroCotizacion: string }> {
    const nuevas = cotizacionesParaEmision(leerCotizacionGeneral(ruta)).filter((o) => nrosFilasCotizacion.includes(o.filaExcel));
    const destinos = leerEmisionGeneral(ruta);
    const yaEstan = new Set(destinos.map((d) => d.nroCotizacion).filter(Boolean));
    const libres = destinos.filter((d) => !d.nroCotizacion);
    const columna = columnaDe(ruta, HOJA_EMISION, 'Nro Cotizacion');
    const celdas: Array<{ fila: number; columna: number; valor: string }> = [];
    const escritas: Array<{ emisionFila: number; nro: string; nroCotizacion: string }> = [];
    for (const o of nuevas) {
        if (yaEstan.has(o.nroCotizacion)) continue;
        const destino = libres.shift();
        if (!destino) break;
        celdas.push({ fila: destino.filaExcel, columna, valor: o.nroCotizacion });
        escritas.push({ emisionFila: destino.filaExcel, nro: destino.nro, nroCotizacion: o.nroCotizacion });
    }
    escribirCeldasXlsx(ruta, HOJA_EMISION, celdas);
    return escritas;
}

/** Escribe los números de póliza obtenidos al emitir (columnas "Nro Poliza Salud" / "Nro Poliza Pension" de Emisión). */
export function escribirPolizas(fila: number, polizas: { salud?: string; pension?: string }, ruta = RUTA_SCTR_GENERAL): void {
    const celdas: Array<{ fila: number; columna: number; valor: string }> = [];
    if (polizas.salud) celdas.push({ fila, columna: columnaDe(ruta, HOJA_EMISION, 'Nro Poliza Salud'), valor: polizas.salud });
    if (polizas.pension) celdas.push({ fila, columna: columnaDe(ruta, HOJA_EMISION, 'Nro Poliza Pension'), valor: polizas.pension });
    escribirCeldasXlsx(ruta, HOJA_EMISION, celdas);
}
