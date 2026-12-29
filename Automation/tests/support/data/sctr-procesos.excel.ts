import fs from 'fs';
import path from 'path';
import { coloresCeldas, leerHojaXlsx } from './xlsx.reader';
import { escribirCeldasXlsx, nombreColumna } from './xlsx.editor';
import { HOJA_COTIZACION, normalizarTexto } from './cotizacion-sctr.excel';
import { HOJA_EMISION, RUTA_SCTR_GENERAL, cotizacionesParaEmision, leerCotizacionGeneral, leerEmisionGeneral } from './sctr-general.excel';

/**
 * Reparto automático de números en SCTR-General.xlsx según los colores de la hoja "Grilla":
 *  - Cotización → Emisión: cada cotización nueva va a la siguiente fila de Emisión de su mismo color (Salud, Pensión, Mixta).
 *  - Emisión → Inclusión, Exclusión, Neteo y Renovación: cada caso recibe la póliza de la fila de Emisión que le corresponde
 *    por tipo (Mixta/Pensión/Salud), tipo de renovación y facturación del nombre del caso; los de validación toman las pólizas
 *    amarillas (Validaciones) y Renovación usa además las grises (Pólizas para renovación). Mixta = solo el número de Salud.
 */
export const HOJA_GRILLA = 'Grilla';
export const HOJAS_PROCESO = ['Inclusión', 'Exclusión', 'Neteo', 'Renovación'] as const;
export type HojaProceso = (typeof HOJAS_PROCESO)[number];
/** Anulación no está en HOJAS_PROCESO (se procesa aparte, con su propia regla: solo pólizas sin tipo de facturación). */
export const HOJA_ANULACION = 'Anulación';
const FILA_ENCABEZADO = 4;

type Tipo = 'mixta' | 'pension' | 'salud';
type Rol = Tipo | 'validaciones' | 'renovacion' | 'no aprobado';
type Celda = { fila: number; columna: number; valor: string };

const sinTildes = (s: string) => normalizarTexto(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const RENOVACIONES = ['MENSUAL', 'BIMESTRAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL'];

/** Hoja Grilla: por sección ("Colores Cotizacion", "Colores Emision"…) el significado de cada color. */
export function leerGrilla(ruta = RUTA_SCTR_GENERAL): Map<string, Map<string, Rol>> {
    const filas = leerHojaXlsx(ruta, HOJA_GRILLA);
    const colores = coloresCeldas(ruta, HOJA_GRILLA);
    const secciones = new Map<string, Map<string, Rol>>();
    let actual: Map<string, Rol> | undefined;
    filas.forEach((fila, i) => {
        const a = (fila?.[0] ?? '').trim();
        const etiqueta = sinTildes(fila?.[1] ?? '');
        const color = colores.get(`A${i + 1}`);
        if (a && /^COLORES\s+/.test(sinTildes(a))) {
            actual = new Map();
            secciones.set(sinTildes(a).replace(/^COLORES\s+/, ''), actual);
        } else if (actual && color && etiqueta) {
            const rol: Rol | undefined = /NO APROBADO/.test(etiqueta) ? 'no aprobado' : /VALIDACION/.test(etiqueta) ? 'validaciones'
                : /RENOVACION/.test(etiqueta) ? 'renovacion' : /MIXTA/.test(etiqueta) ? 'mixta' : /PENSION/.test(etiqueta) ? 'pension' : /SALUD/.test(etiqueta) ? 'salud' : undefined;
            if (rol) actual.set(color, rol);
        }
    });
    for (const s of ['COTIZACION', 'EMISION']) if (!secciones.get(s)?.size) throw new Error(`La hoja Grilla no define los "Colores ${s.toLowerCase()}"`);
    return secciones;
}

const esTipo = (r?: Rol): r is Tipo => r === 'mixta' || r === 'pension' || r === 'salud';

function columnaDe(filas: string[][], hoja: string, nombre: string): number {
    const c = (filas[FILA_ENCABEZADO - 1] ?? []).map(normalizarTexto).indexOf(normalizarTexto(nombre));
    if (c < 0) throw new Error(`El Excel no tiene la columna "${nombre}" en la hoja ${hoja}`);
    return c;
}

/** Copia de seguridad del Excel antes de sobrescribir números (reports/respaldos, no se versiona). */
function respaldar(ruta: string, motivo: string): string {
    const dir = path.resolve(__dirname, '../../../reports/respaldos');
    fs.mkdirSync(dir, { recursive: true });
    const sello = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const destino = path.join(dir, `${path.basename(ruta, '.xlsx')}-${sello}-antes-${motivo}.xlsx`);
    fs.copyFileSync(ruta, destino);
    return destino;
}

export type CotizacionCopiada = { emisionFila: number; nro: string; nroCotizacion: string; tipo: Tipo; reemplazo?: string };
export type ResultadoCopiaEmision = { copiadas: CotizacionCopiada[]; sinFila: Array<{ nro: string; nroCotizacion: string; tipo: string }>; respaldo?: string };

/**
 * Copia a Emisión las cotizaciones indicadas (filas de la hoja Cotización; sin filtro = todas las vigentes) según su color:
 * cada una va a la siguiente fila de Emisión del mismo color (columna "Nro Cotizacion") que esté vacía o que tenga un número
 * de un ciclo anterior (ya no figura en Cotización). En esas filas se borran "Nro Poliza Salud/Pension" para que la emisión
 * las vuelva a emitir. Naranjas (no aprobadas) no se copian; las que no tienen fila de su color quedan de reserva en Cotización.
 */
export function propagarCotizacionesAEmision(filasCotizacion?: number[], ruta = RUTA_SCTR_GENERAL): ResultadoCopiaEmision {
    const grilla = leerGrilla(ruta);
    const rolCot = grilla.get('COTIZACION')!;
    const vigentes = cotizacionesParaEmision(leerCotizacionGeneral(ruta));
    const numerosVigentes = new Set(vigentes.map((c) => c.nroCotizacion));
    const coloresCot = coloresCeldas(ruta, HOJA_COTIZACION);
    const colCot = nombreColumna(columnaDe(leerHojaXlsx(ruta, HOJA_COTIZACION), HOJA_COTIZACION, 'Nro Cotizacion'));

    const filasEm = leerHojaXlsx(ruta, HOJA_EMISION);
    const colNro = columnaDe(filasEm, HOJA_EMISION, 'Nro Cotizacion');
    const colSalud = columnaDe(filasEm, HOJA_EMISION, 'Nro Poliza Salud');
    const colPension = columnaDe(filasEm, HOJA_EMISION, 'Nro Poliza Pension');
    const coloresEm = coloresCeldas(ruta, HOJA_EMISION);
    const emision = leerEmisionGeneral(ruta);
    const yaEstan = new Set(emision.map((e) => e.nroCotizacion).filter(Boolean));
    const libres = (tipo: Tipo) => emision.filter((e) => rolCot.get(coloresEm.get(`${nombreColumna(colNro)}${e.filaExcel}`) ?? '') === tipo
        && (!e.nroCotizacion || !numerosVigentes.has(e.nroCotizacion)));
    const disponibles = new Map<Tipo, ReturnType<typeof libres>>((['mixta', 'pension', 'salud'] as Tipo[]).map((t) => [t, libres(t)]));

    const r: ResultadoCopiaEmision = { copiadas: [], sinFila: [] };
    const celdas: Celda[] = [];
    for (const c of vigentes) {
        if (filasCotizacion && !filasCotizacion.includes(c.filaExcel)) continue;
        if (yaEstan.has(c.nroCotizacion)) continue;
        const rol = rolCot.get(coloresCot.get(`${colCot}${c.filaExcel}`) ?? '');
        if (!esTipo(rol)) { r.sinFila.push({ nro: c.nro, nroCotizacion: c.nroCotizacion, tipo: rol ?? 'sin color en Grilla' }); continue; }
        const destino = disponibles.get(rol)!.shift();
        if (!destino) { r.sinFila.push({ nro: c.nro, nroCotizacion: c.nroCotizacion, tipo: rol }); continue; }
        celdas.push({ fila: destino.filaExcel, columna: colNro, valor: c.nroCotizacion },
            { fila: destino.filaExcel, columna: colSalud, valor: '' }, { fila: destino.filaExcel, columna: colPension, valor: '' });
        r.copiadas.push({ emisionFila: destino.filaExcel, nro: destino.nro, nroCotizacion: c.nroCotizacion, tipo: rol, reemplazo: destino.nroCotizacion || undefined });
    }
    if (r.copiadas.some((c) => c.reemplazo)) r.respaldo = respaldar(ruta, 'cotizaciones-a-emision');
    escribirCeldasXlsx(ruta, HOJA_EMISION, celdas);
    return r;
}

/** Texto para la consola con las cotizaciones copiadas a Emisión y las que quedaron de reserva. */
export function resumenCopiaEmision(r: ResultadoCopiaEmision): string {
    return [
        `Cotizaciones a Emisión: ${r.copiadas.length} copiada(s)` + (r.respaldo ? ` (respaldo: ${r.respaldo})` : ''),
        ...r.copiadas.map((x) => `  ${x.nro} ← ${x.nroCotizacion} (${x.tipo}${x.reemplazo ? `, reemplaza ${x.reemplazo}` : ''})`),
        ...(r.sinFila.length ? ['  Sin fila libre de su color en Emisión (quedan de reserva): ' + r.sinFila.map((x) => `${x.nro}=${x.nroCotizacion} (${x.tipo})`).join(', ')] : []),
    ].join('\n');
}

type PolizaEmision = { nro: string; tipo: Tipo; rol: Rol; renovacion: string; facturacion: string; salud: string; pension: string };

function facturacionDe(texto: string): string {
    const t = sinTildes(texto);
    return /ANTICIPADA/.test(t) ? 'ANTICIPADA' : /ACUMULADA/.test(t) ? 'ACUMULADA' : /MIXTA/.test(t) ? 'MIXTA' : 'NORMAL';
}

/** Pólizas de la hoja Emisión con su papel según la Grilla (color de "Nro Poliza Salud/Pension") y su tipo (color de "Nro Cotizacion"). */
function polizasDeEmision(ruta: string, grilla: Map<string, Map<string, Rol>>): PolizaEmision[] {
    const rolCot = grilla.get('COTIZACION')!;
    const rolEm = grilla.get('EMISION')!;
    const filas = leerHojaXlsx(ruta, HOJA_EMISION);
    const colores = coloresCeldas(ruta, HOJA_EMISION);
    const [cNro, cSalud, cPension] = ['Nro Cotizacion', 'Nro Poliza Salud', 'Nro Poliza Pension'].map((n) => nombreColumna(columnaDe(filas, HOJA_EMISION, n)));
    return leerEmisionGeneral(ruta).flatMap((e) => {
        const tipo = rolCot.get(colores.get(`${cNro}${e.filaExcel}`) ?? '');
        const rol = [cSalud, cPension].map((c) => rolEm.get(colores.get(`${c}${e.filaExcel}`) ?? '')).find((x) => x && x !== 'no aprobado');
        if (!esTipo(tipo) || !rol) return [];
        const facturacion = e.facturacionAnticipada ? 'ANTICIPADA' : e.facturacionAcumulada ? 'ACUMULADA' : e.facturacionMixta ? 'MIXTA' : 'NORMAL';
        return [{ nro: e.nro, tipo, rol, renovacion: sinTildes(e.tipoRenovacion), facturacion, salud: e.polizaSalud, pension: e.polizaPension }];
    });
}

export type AsignacionProceso = { hoja: HojaProceso | typeof HOJA_ANULACION; fila: number; caso: string; origen?: string; salud: string; pension: string; cambio: boolean; motivo?: string };
export type ResultadoAsignacionProcesos = { asignaciones: AsignacionProceso[]; respaldo?: string };

/**
 * Calcula qué póliza de Emisión usa cada caso de Inclusión, Exclusión, Neteo y Renovación (reglas de la Grilla, ver arriba).
 *  - "Generar … póliza MIXTA|PENSION|SALUD con … renovación X … facturación Y": la póliza Mixta/Pensión/Salud de Emisión con esa
 *    renovación y facturación (Renovación también busca entre las grises "Pólizas para renovación").
 *  - Validaciones (amarillas): "situación del cliente" → la de facturación anticipada; "descarga de archivo" → la Mensual;
 *    "rango de fecha … renovación X" → la de renovación X; el resto, en orden, las de renovación Mensual, Bimestral, Trimestral…
 */
export function calcularPolizasProcesos(ruta = RUTA_SCTR_GENERAL): AsignacionProceso[] {
    const grilla = leerGrilla(ruta);
    const polizas = polizasDeEmision(ruta, grilla);
    const validaciones = polizas.filter((p) => p.rol === 'validaciones');
    const validacionNormal = (ren: string) => validaciones.find((p) => p.renovacion === ren && p.facturacion === 'NORMAL');
    const salida: AsignacionProceso[] = [];
    for (const hoja of HOJAS_PROCESO) {
        const filas = leerHojaXlsx(ruta, hoja);
        const cSalud = columnaDe(filas, hoja, 'Nro Poliza Salud');
        const cPension = columnaDe(filas, hoja, 'Nro Poliza Pension');
        const cNombre = columnaDe(filas, hoja, 'Nombre Caso');
        const sinRenovacion = RENOVACIONES.map(validacionNormal).filter((p): p is PolizaEmision => !!p);
        filas.forEach((fila, i) => {
            const caso = (fila?.[0] ?? '').trim();
            if (i < FILA_ENCABEZADO || !caso) return;
            const nombre = sinTildes(fila[cNombre] ?? '');
            let origen: PolizaEmision | undefined;
            let motivo: string | undefined;
            const m = /POLIZA (MIXTA|PENSION|SALUD) CON (?:TIPO DE )?RENOVACION (MENSUAL|BIMESTRAL|TRIMESTRAL|SEMESTRAL|ANUAL)/.exec(nombre);
            if (m) {
                const tipo = m[1].toLowerCase() as Tipo;
                const facturacion = facturacionDe(nombre.split('FACTURACION').slice(1).join(' '));
                const roles: Rol[] = hoja === 'Renovación' ? [tipo, 'renovacion'] : [tipo];
                const c = polizas.filter((p) => roles.includes(p.rol) && p.tipo === tipo && p.renovacion === m[2] && p.facturacion === facturacion);
                origen = c[0];
                if (c.length !== 1) motivo = c.length ? `varias pólizas posibles en Emisión (${c.map((p) => p.nro).join(', ')}); se usa ${c[0].nro}` : `Emisión no tiene póliza ${m[1]} ${m[2]} facturación ${facturacion} con el color de la Grilla`;
            } else if (/SITUACION DEL CLIENTE/.test(nombre)) {
                origen = validaciones.find((p) => p.facturacion === 'ANTICIPADA');
            } else if (/DE?S?CARGA DE ARCHIVO/.test(nombre)) {
                origen = validacionNormal('MENSUAL');
            } else if (/RANGO DE FECHA/.test(nombre)) {
                const ren = RENOVACIONES.find((r) => nombre.includes(r));
                origen = ren ? validacionNormal(ren) : undefined;
            } else {
                origen = sinRenovacion.shift();
            }
            if (!origen && !motivo) motivo = 'sin póliza de origen en Emisión para este caso';
            const tipo = origen?.tipo;
            const salud = origen && tipo !== 'pension' ? origen.salud : '';
            const pension = origen && tipo === 'pension' ? origen.pension : '';
            if (origen && !salud && !pension) motivo = `la fila ${origen.nro} de Emisión aún no tiene póliza`;
            const actualSalud = (fila[cSalud] ?? '').trim();
            const actualPension = (fila[cPension] ?? '').trim();
            salida.push({ hoja, fila: i + 1, caso, origen: origen?.nro, salud, pension, motivo, cambio: actualSalud !== salud || actualPension !== pension });
        });
    }
    salida.push(...calcularPolizasAnulacion(ruta, polizas));
    return salida;
}

/** Pólizas ya anuladas con éxito (resultados.json de anulacion-lote): no se vuelven a asignar. */
function polizasYaAnuladas(): Set<string> {
    const f = path.resolve(__dirname, '../../../reports/procesos/anulacion-lote/resultados.json');
    if (!fs.existsSync(f)) return new Set();
    try {
        const r = JSON.parse(fs.readFileSync(f, 'utf8')) as Record<string, { resultado?: string; poliza?: string }>;
        // Éxito, o fallo porque la app ya la mostraba como no vigente (anulada antes): en ambos casos ya no sirve para anular
        return new Set(Object.values(r).filter((x) => x.poliza && (x.resultado === 'Éxito' || /no está vigente/i.test((x as { detalle?: string }).detalle ?? ''))).map((x) => x.poliza!));
    } catch { return new Set(); }
}

/**
 * Anulación: solo sirven pólizas de Emisión SIN tipo de facturación (ni anticipada, ni acumulada, ni mixta), del tipo que pide el caso
 * (Mixta / Pensión / Salud, con el color de esa Grilla) y que no estén ya anuladas. Cada caso usa una póliza distinta.
 * Los casos de validación ("Tipo de prueba" = Validación: AN-007, AN-008) conservan su póliza ("No se borra, se reutiliza").
 * Una póliza ya puesta en el caso se respeta si cumple la regla; si no, se reemplaza por la siguiente disponible.
 */
function calcularPolizasAnulacion(ruta: string, polizas: PolizaEmision[]): AsignacionProceso[] {
    const filas = leerHojaXlsx(ruta, HOJA_ANULACION);
    const [cNombre, cSalud, cPension] = ['Nombre Caso', 'Nro Poliza Salud', 'Nro Poliza Pension'].map((n) => columnaDe(filas, HOJA_ANULACION, n));
    const cTipoPrueba = (filas[FILA_ENCABEZADO - 1] ?? []).map(normalizarTexto).indexOf(normalizarTexto('Tipo de prueba'));
    const anuladas = polizasYaAnuladas();
    const numero = (p: PolizaEmision) => (p.tipo === 'pension' ? p.pension : p.salud);
    const normales = (tipo: Tipo) => polizas.filter((p) => p.rol === tipo && p.tipo === tipo && p.facturacion === 'NORMAL' && numero(p) && !anuladas.has(numero(p)));
    type Caso = { fila: number; caso: string; tipo: Tipo; actual: string };
    const casos: Caso[] = [];
    filas.forEach((f, i) => {
        const caso = (f?.[0] ?? '').trim();
        if (i < FILA_ENCABEZADO || !caso) return;
        if (cTipoPrueba >= 0 && /valid/i.test(f[cTipoPrueba] ?? '')) return;
        const m = /POLIZA (MIXTA|PENSION|SALUD)/.exec(sinTildes(f[cNombre] ?? ''));
        if (!m) return;
        casos.push({ fila: i + 1, caso, tipo: m[1].toLowerCase() as Tipo, actual: (f[cSalud] ?? '').trim() || (f[cPension] ?? '').trim() });
    });
    const usadas = new Set<string>();
    const elegida = new Map<string, PolizaEmision>();
    // 1) se respetan las que ya cumplen la regla
    for (const c of casos) {
        const ok = normales(c.tipo).find((p) => numero(p) === c.actual && !usadas.has(numero(p)));
        if (ok) { usadas.add(numero(ok)); elegida.set(c.caso, ok); }
    }
    // 2) a las demás se les da la siguiente póliza sin facturación que quede libre
    const salida: AsignacionProceso[] = [];
    for (const c of casos) {
        let origen = elegida.get(c.caso);
        let motivo: string | undefined;
        if (!origen) {
            origen = normales(c.tipo).find((p) => !usadas.has(numero(p)));
            if (origen) usadas.add(numero(origen));
            else motivo = `Emisión no tiene otra póliza ${c.tipo.toUpperCase()} sin tipo de facturación disponible para anular`;
        }
        const salud = origen && c.tipo !== 'pension' ? origen.salud : '';
        const pension = origen && c.tipo === 'pension' ? origen.pension : '';
        const actualSalud = (filas[c.fila - 1]?.[cSalud] ?? '').trim();
        const actualPension = (filas[c.fila - 1]?.[cPension] ?? '').trim();
        salida.push({ hoja: HOJA_ANULACION, fila: c.fila, caso: c.caso, origen: origen?.nro, salud, pension, motivo, cambio: !!origen && (actualSalud !== salud || actualPension !== pension) });
    }
    return salida;
}

/**
 * Escribe en Inclusión, Exclusión, Neteo y Renovación las pólizas que les tocan (solo celdas que cambian; si el caso no tiene
 * póliza de origen, se deja lo que ya tenía). Hace un respaldo del Excel antes de sobrescribir.
 */
export function propagarPolizasAProcesos(ruta = RUTA_SCTR_GENERAL): ResultadoAsignacionProcesos {
    const asignaciones = calcularPolizasProcesos(ruta);
    const aplicar = asignaciones.filter((a) => a.cambio && (a.salud || a.pension));
    const r: ResultadoAsignacionProcesos = { asignaciones };
    if (!aplicar.length) return r;
    r.respaldo = respaldar(ruta, 'polizas-a-procesos');
    for (const hoja of [...HOJAS_PROCESO, HOJA_ANULACION]) {
        const filas = leerHojaXlsx(ruta, hoja);
        const cSalud = columnaDe(filas, hoja, 'Nro Poliza Salud');
        const cPension = columnaDe(filas, hoja, 'Nro Poliza Pension');
        escribirCeldasXlsx(ruta, hoja, aplicar.filter((a) => a.hoja === hoja)
            .flatMap((a) => [{ fila: a.fila, columna: cSalud, valor: a.salud }, { fila: a.fila, columna: cPension, valor: a.pension }]));
    }
    return r;
}

/** Texto para la consola con lo que se copió o cambió (y lo que no se pudo asignar). */
export function resumenAsignacionProcesos(r: ResultadoAsignacionProcesos): string {
    const cambios = r.asignaciones.filter((a) => a.cambio && (a.salud || a.pension));
    const pendientes = r.asignaciones.filter((a) => a.motivo && /aún no tiene póliza/.test(a.motivo));
    const avisos = r.asignaciones.filter((a) => a.motivo && !pendientes.includes(a));
    return [
        `Pólizas a procesos: ${cambios.length} caso(s) actualizados` + (r.respaldo ? ` (respaldo: ${r.respaldo})` : ''),
        ...cambios.map((a) => `  ${a.caso} ← ${a.origen}: ${a.salud || a.pension}`),
        ...(pendientes.length ? [`  Sin cambio, su fila de Emisión aún no tiene póliza (se copian al emitir): ${pendientes.map((a) => a.caso).join(', ')}`] : []),
        ...avisos.map((a) => `  ⚠ ${a.caso}: ${a.motivo}`),
    ].join('\n');
}

/** Casos de una hoja de proceso con su póliza (Salud si la tiene, si no Pensión), en el orden del Excel. */
export function leerCasosProceso(hoja: HojaProceso | typeof HOJA_ANULACION, ruta = RUTA_SCTR_GENERAL): Array<{ nro: string; nombre: string; poliza: string; filaExcel: number; tipoPrueba: string }> {
    const filas = leerHojaXlsx(ruta, hoja);
    const [cNombre, cSalud, cPension] = ['Nombre Caso', 'Nro Poliza Salud', 'Nro Poliza Pension'].map((n) => columnaDe(filas, hoja, n));
    const cTipo = (filas[FILA_ENCABEZADO - 1] ?? []).map(normalizarTexto).indexOf(normalizarTexto('Tipo de prueba'));
    return filas.flatMap((f, i) => {
        const nro = (f?.[0] ?? '').trim();
        if (i < FILA_ENCABEZADO || !nro) return [];
        return [{ nro, nombre: (f[cNombre] ?? '').trim(), poliza: (f[cSalud] ?? '').trim() || (f[cPension] ?? '').trim(), filaExcel: i + 1, tipoPrueba: cTipo < 0 ? '' : (f[cTipo] ?? '').trim() }];
    });
}

/**
 * Anulación: tras anular con éxito una póliza se borra de la hoja "Anulación" (ya no sirve para nada). Se hace un respaldo antes.
 * Los casos de validación (AN-007, AN-008: "No se borra, se reutiliza" en la Grilla) no pasan por aquí.
 */
export function borrarPolizaAnulada(nro: string, ruta = RUTA_SCTR_GENERAL): string {
    const filas = leerHojaXlsx(ruta, HOJA_ANULACION);
    const [cSalud, cPension] = ['Nro Poliza Salud', 'Nro Poliza Pension'].map((n) => columnaDe(filas, HOJA_ANULACION, n));
    const i = filas.findIndex((f, k) => k >= FILA_ENCABEZADO && (f?.[0] ?? '').trim() === nro);
    if (i < 0) throw new Error(`El caso ${nro} no está en la hoja ${HOJA_ANULACION}`);
    const respaldo = respaldar(ruta, `borrar-poliza-anulada-${nro}`);
    escribirCeldasXlsx(ruta, HOJA_ANULACION, [{ fila: i + 1, columna: cSalud, valor: '' }, { fila: i + 1, columna: cPension, valor: '' }]);
    return respaldo;
}
