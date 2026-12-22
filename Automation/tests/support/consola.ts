/**
 * Salida de consola resumida para Cotización, Emisión e Inclusión/Exclusión/Neteo/Renovación:
 *   - una línea al iniciar cada caso y una línea de resultado pintada: verde PASS, rojo FAIL, amarillo VALIDACIÓN, con su duración;
 *   - al final, el conteo y el tiempo total de la ejecución.
 * El detalle paso a paso (avisos de la app, reintentos, recargas) solo sale con SCTR_DETALLE=1; igual queda en los resultados/reportes.
 */
export type EstadoCaso = 'PASS' | 'FAIL' | 'VALIDACION';

const COLOR: Record<EstadoCaso, string> = { PASS: '\x1b[32m', FAIL: '\x1b[31m', VALIDACION: '\x1b[33m' };
const ETIQUETA: Record<EstadoCaso, string> = { PASS: 'PASS      ', FAIL: 'FAIL      ', VALIDACION: 'VALIDACIÓN' };
const GRIS = '\x1b[90m';
const FIN = '\x1b[0m';

export const conDetalle = () => process.env.SCTR_DETALLE === '1';

/** 42s · 3m 05s · 1h 02m 10s */
export function duracion(ms: number): string {
    const s = Math.round(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const dos = (n: number) => String(n).padStart(2, '0');
    return h ? `${h}h ${dos(m)}m ${dos(r)}s` : m ? `${m}m ${dos(r)}s` : `${r}s`;
}

const hora = () => new Date().toLocaleTimeString('es-PE', { hour12: false });

export class ConsolaEjecucion {
    private inicio = Date.now();
    private readonly conteo: Record<EstadoCaso, number> = { PASS: 0, FAIL: 0, VALIDACION: 0 };
    private omitidos = 0;

    private readonly proceso: string;

    constructor(proceso: string) { this.proceso = proceso; }

    /** Marca el inicio de la ejecución (desde aquí se mide el tiempo total). */
    iniciar(): void {
        this.inicio = Date.now();
        console.log(`\n[${this.proceso}] Inicio ${hora()}`);
    }

    /** Caso que empieza a ejecutarse. */
    iniciaCaso(nro: string, extra?: string): void {
        console.log(`${GRIS}[${this.proceso} ${hora()}] ▶ ${nro}${extra ? ` · ${extra}` : ''}${FIN}`);
    }

    /** Resultado del caso, en color, con su duración y un dato corto (constancia, póliza o el error). */
    caso(nro: string, estado: EstadoCaso, ms: number, extra?: string): void {
        this.conteo[estado]++;
        const dato = extra ? ` · ${extra.replace(/\s+/g, ' ').slice(0, 140)}` : '';
        console.log(`${COLOR[estado]}[${this.proceso}] ${nro}  ${ETIQUETA[estado]}  ${duracion(ms).padStart(9)}${dato}${FIN}`);
    }

    /** Casos que no se ejecutan (p. ej. ya emitidos): solo se cuentan en el total. */
    omitido(): void { this.omitidos++; }

    /** Mensaje de detalle: solo con SCTR_DETALLE=1. */
    detalle(nro: string, mensaje: string): void {
        if (conDetalle()) console.log(`${GRIS}[${this.proceso} ${hora()}] ${nro}: ${mensaje}${FIN}`);
    }

    /** Resumen final con el tiempo total de toda la ejecución. */
    total(): void {
        const c = this.conteo;
        const casos = c.PASS + c.FAIL + c.VALIDACION;
        console.log([
            `\n[${this.proceso}] Fin ${hora()} · ${casos} caso(s): `,
            `${COLOR.PASS}${c.PASS} PASS${FIN} · `,
            `${COLOR.FAIL}${c.FAIL} FAIL${FIN} · `,
            `${COLOR.VALIDACION}${c.VALIDACION} VALIDACIÓN${FIN}`,
            this.omitidos ? ` · ${this.omitidos} omitido(s)` : '',
            ` · Tiempo total ${duracion(Date.now() - this.inicio)}\n`,
        ].join(''));
    }
}

/**
 * Reanudación: un caso que ya terminó en Éxito para la MISMA póliza (según resultados.json) no se vuelve a ejecutar,
 * así al reejecutar solo corren los pendientes y los fallidos. Si la póliza cambió (nueva emisión), el caso sí corre.
 * Para forzar todos: SCTR_REEJECUTAR=1.
 */
export function casosPendientes<T extends { nro: string; poliza: string }>(
    casos: T[], resultados: Record<string, unknown>, consola: ConsolaEjecucion,
): T[] {
    if (process.env.SCTR_REEJECUTAR === '1') return casos;
    const hechos = casos.filter((c) => {
        const r = resultados[c.nro] as { resultado?: string; poliza?: string } | undefined;
        return r?.resultado === 'Éxito' && r.poliza === c.poliza;
    });
    for (let i = 0; i < hechos.length; i++) consola.omitido();
    if (hechos.length) {
        console.log(`${GRIS}Ya procesados, se omiten (${hechos.length}): ${hechos.map((c) => c.nro).join(', ')} · para repetirlos: SCTR_REEJECUTAR=1${FIN}`);
    }
    return casos.filter((c) => !hechos.includes(c));
}
