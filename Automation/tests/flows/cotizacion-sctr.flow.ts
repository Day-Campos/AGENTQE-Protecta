import { Page } from '@playwright/test';
import { BaseFlow } from './base.flow';
import { SctrLoginPage } from '../pages/sctr-login.page';
import { SctrMenuPage } from '../pages/sctr-menu.page';
import { EstadoFormularioSctr, OpcionNoDisponibleError, SeccionSctr, SctrCotizadorPage } from '../pages/sctr-cotizador.page';
import { DialogoPage } from '../pages/common/dialogo.page';
import { environment } from '../support/environment';
import { FilaCotizacionSctr, leerExcelCotizacionSctr, normalizarTexto } from '../support/data/cotizacion-sctr.excel';

export type Evidencia = { nombre: string; imagen: Buffer };
export type ResultadoFilaSctr = {
    indice: number;
    datos: FilaCotizacionSctr;
    resultado: 'Éxito' | 'Éxito con observación' | 'Fallo';
    numeroCotizacion?: string;
    observacion?: string;
    causa?: string;
    mensaje?: string;
    notas: string[];
    /** Validaciones de la aplicación que permitieron continuar (R-6 (a)): mensaje y captura; no son Fallo. */
    validaciones: Array<{ momento: string; mensaje: string; captura: Buffer }>;
    estado?: EstadoFormularioSctr;
    evidencias: Evidencia[];
    capturaFallo?: Buffer;
};
export type ResultadoEjecucionSctr = {
    fechaHora: string;
    resultadoGlobal: 'Éxito' | 'Fallo' | 'Sin datos';
    causa?: string;
    mensaje?: string;
    capturaFallo?: Buffer;
    /** Hitos en orden: 'autenticación', 'lectura Excel', 'fila 1', … */
    hitos: string[];
    /** Peticiones de autenticación enviadas a la aplicación durante la ejecución. */
    autenticaciones: number;
    /** Veces que la app volvió a la pantalla de login mientras se procesaban las filas. */
    regresosAlLogin: number;
    lecturasExcel: number;
    filas: ResultadoFilaSctr[];
    evidencias: Evidencia[];
};

const SECCIONES_POR_PRODUCTO: Record<string, SeccionSctr[]> = {
    'salud': ['SALUD'],
    'pension': ['PENSIÓN'],
    'ambos productos': ['SALUD', 'PENSIÓN'],
};
const CATEGORIAS = ['Administrativo', 'Obrero', 'Obrero Alto Riesgo'] as const;

/**
 * Flujo de negocio: Cotización SCTR data-driven (SCTR-1). Login una sola vez → lectura del Excel →
 * por fila: contratante, oficina y datos comerciales, producto, tarifarios, cotizador, cálculo, número.
 * Una fila que falla se registra (causa, mensaje y captura del punto de fallo) y el lote continúa (REQ-11).
 */
export class CotizacionSctrFlow extends BaseFlow {
    private readonly loginPage: SctrLoginPage;
    private readonly menuPage: SctrMenuPage;
    private readonly cotizadorPage: SctrCotizadorPage;
    private readonly dialogo: DialogoPage;
    private credenciales?: { usuario: string; contrasena: string };
    private rutaExcel?: string;
    resultado?: ResultadoEjecucionSctr;

    constructor(page: Page) {
        super(page);
        this.loginPage = new SctrLoginPage(page);
        this.menuPage = new SctrMenuPage(page);
        this.cotizadorPage = new SctrCotizadorPage(page);
        this.dialogo = new DialogoPage(page);
    }

    usarCredenciales(credenciales: { usuario: string; contrasena: string }) {
        this.credenciales = credenciales;
    }

    usarExcel(ruta: string) {
        this.rutaExcel = ruta;
    }

    async ejecutar(): Promise<ResultadoEjecucionSctr> {
        if (!this.credenciales) throw new Error('No se indicaron las credenciales de la ejecución');
        if (!this.rutaExcel) throw new Error('No se indicó la ruta del Excel');
        const r: ResultadoEjecucionSctr = {
            fechaHora: new Date().toISOString(), resultadoGlobal: 'Fallo', hitos: [], autenticaciones: 0,
            regresosAlLogin: 0, lecturasExcel: 0, filas: [], evidencias: [],
        };
        this.resultado = r;
        // Ninguna acción espera indefinidamente (REQ-11.5): el timeout de la app es configurable con SCTR_TIMEOUT_MS
        this.page.setDefaultTimeout(environment.sctrTimeoutMs);
        let procesandoFilas = false;
        this.page.on('request', (req) => {
            if (req.method() === 'POST' && /globalAuthentication\/.*authentication/i.test(req.url())) r.autenticaciones += 1;
        });
        this.page.on('framenavigated', (frame) => {
            if (procesandoFilas && frame === this.page.mainFrame() && /\/login\/?$/.test(new URL(frame.url()).pathname)) r.regresosAlLogin += 1;
        });

        // 1) Autenticación, una sola vez y antes de leer el Excel (REQ-1, Q26)
        await this.loginPage.abrir();
        await this.loginPage.ingresarCredenciales(this.credenciales.usuario, this.credenciales.contrasena);
        const login = await this.loginPage.esperarResultado(environment.sctrTimeoutMs).catch((e: Error) => e);
        if (login !== 'ok') {
            r.causa = login instanceof Error ? `Error de autenticación: ${login.message}` : 'Error de autenticación: credencial inválida';
            r.mensaje = await this.loginPage.textoMensajeError();
            r.capturaFallo = await this.captura();
            return r; // REQ-13: finaliza sin leer el Excel
        }
        await this.menuPage.validarSesionIniciada();
        r.hitos.push('autenticación');
        r.evidencias.push({ nombre: 'Inicio de sesión', imagen: await this.captura() });

        // 2) Lectura y validación del Excel (REQ-2)
        let filas: FilaCotizacionSctr[];
        try {
            r.lecturasExcel += 1;
            filas = leerExcelCotizacionSctr(this.rutaExcel);
            r.hitos.push('lectura Excel');
        } catch (e) {
            r.causa = `Excel inválido: ${(e as Error).message}`; // fuera de la aplicación: sin captura
            return r;
        }
        if (!filas.length) {
            r.resultadoGlobal = 'Sin datos';
            r.causa = 'No se encontraron filas para procesar';
            return r;
        }

        // 3) Filas: cada una independiente; el lote no se detiene (REQ-11.4)
        procesandoFilas = true;
        for (const fila of filas) {
            r.hitos.push(`fila ${fila.indice}`);
            r.filas.push(await this.procesarFila(fila));
        }
        procesandoFilas = false;
        r.resultadoGlobal = r.filas.every((f) => f.resultado !== 'Fallo') ? 'Éxito' : 'Fallo';
        return r;
    }

    private async procesarFila(fila: FilaCotizacionSctr): Promise<ResultadoFilaSctr> {
        const rf: ResultadoFilaSctr = { indice: fila.indice, datos: fila, resultado: 'Fallo', notas: [], validaciones: [], evidencias: [] };
        const evidencia = async (nombre: string) => rf.evidencias.push({ nombre: `Fila ${fila.indice} - ${nombre}`, imagen: await this.captura() });

        // Validación del framework antes de usar la aplicación (REQ-5.11): sin captura
        const secciones = SECCIONES_POR_PRODUCTO[normalizarTexto(fila.productos)];
        const faltantes = [
            ['Tipo Documento', fila.tipoDocumento], ['Nro Documento', fila.nroDocumento], ['Oficina', fila.oficina],
            ['Productos', fila.productos], ['Tipo de Tasa', fila.tipoTasa],
            ...(secciones ?? []).map((s) => [s === 'SALUD' ? 'Tarifario Salud' : 'Tarifario Pension', this.tarifarioDe(fila, s)]),
        ].filter(([, v]) => !v).map(([c]) => c);
        if (faltantes.length || !secciones) {
            rf.causa = faltantes.length
                ? `Fila inválida (framework): celda vacía en ${faltantes.join(', ')}`
                : `Fila inválida (framework): producto "${fila.productos}" no reconocido`;
            return rf;
        }

        try {
            await this.menuPage.irACotizar();
            await this.cotizadorPage.esperarListo();

            // Búsqueda del contratante (REQ-5.1)
            await this.cotizadorPage.buscarContratante(fila.tipoDocumento, fila.nroDocumento);
            await this.atenderAvisoContratante();
            await evidencia('Búsqueda del contratante');

            // Oficina comercial (REQ-4) y producto (REQ-3)
            await this.cotizadorPage.seleccionarOficina(fila.oficina);
            await this.cotizadorPage.seleccionarProducto(fila.productos);
            await evidencia('Selección de producto');

            // Actividad y Sub Actividad: las completa la aplicación, solo evidencia (Q40)
            await this.cotizadorPage.esperarUbicacion();
            const previo = await this.cotizadorPage.leerEstado();
            await evidencia('Actividad y subactividad completadas por la aplicación');
            if (!previo.actividad || !previo.subActividad) {
                rf.notas.push('La aplicación no completó Actividad a Realizar o Sub Actividades (P-1, sin regla definida)');
            }

            // Ubicación completada por la aplicación (REQ-5.7, REQ-5.8, Q31)
            const { departamento, provincia, distrito } = previo.ubicacion;
            await evidencia('Ubicación completada por la aplicación');
            if (!departamento || !provincia || !distrito) {
                throw new Error(`La aplicación no completó la ubicación (Departamento "${departamento}", Provincia "${provincia}", Distrito "${distrito}")`);
            }

            // Trabajos en Mina (REQ-5.14, Q45): "Si" marca la casilla; vacía la deja sin marcar
            await this.cotizadorPage.marcarTrabajosEnMina(normalizarTexto(fila.trabajosEnMina) === 'si');

            // Tipo de Tasa, tarifarios y Prima Mínima Propuesta (REQ-5.2 a REQ-5.5)
            await this.cotizadorPage.seleccionarTipoTasa(fila.tipoTasa);
            for (const s of secciones) {
                if (!(await this.cotizadorPage.tarifarioVisible(s))) throw new Error(`La aplicación no muestra el Tarifario ${s} para el producto "${fila.productos}"`);
                await this.cotizadorPage.seleccionarTarifario(s, this.tarifarioDe(fila, s));
            }

            // Datos comerciales: Propuesta Salud / Pensión solo si la aplicación las muestra (REQ-4.2, REQ-4.3, Q32).
            // Van antes de Prima Mínima: si la prima se marca primero, la app revierte la casilla PROPUESTA.
            for (const s of ['SALUD', 'PENSIÓN'] as SeccionSctr[]) {
                const propuesta = s === 'SALUD' ? fila.propuestaSalud : fila.propuestaPension;
                const disponible = await this.cotizadorPage.propuestaDisponible(s);
                if (disponible && propuesta) await this.cotizadorPage.ingresarPropuesta(s, propuesta);
                else if (!disponible && propuesta) rf.notas.push(`No se ingresó Propuesta ${s === 'SALUD' ? 'Salud' : 'Pensión'} = ${propuesta}: no aplica al producto`);
            }
            await evidencia('Oficina comercial y datos comerciales');
            await evidencia('Selección de tarifarios');

            // Cotizador por categoría (REQ-5.6): se envía tal cual, sin validar en el framework (Q33)
            for (const c of CATEGORIAS) {
                await this.cotizadorPage.ingresarCategoria(c, fila.categorias[c].trabajadores, fila.categorias[c].planilla);
            }
            await evidencia('Ingreso de trabajadores y planillas');

            // Cálculo y validación de resultados (REQ-6, REQ-7)
            await this.cotizadorPage.calcular();
            await this.registrarValidaciones(rf, 'Cálculo');
            // Prima Mínima Propuesta por sección del producto; la de otra sección se ignora con nota (REQ-5.3 a REQ-5.5).
            // Orden que dicta la aplicación: se aplica después de Calcular (Calcular la borra) y actualiza la Prima Neta sin recalcular.
            for (const s of ['SALUD', 'PENSIÓN'] as SeccionSctr[]) {
                const prima = s === 'SALUD' ? fila.primaMS : fila.primaMP;
                if (secciones.includes(s)) await this.cotizadorPage.configurarPrimaMinima(s, prima);
                else if (prima) rf.notas.push(`Se ignoró ${s === 'SALUD' ? 'Prima MS' : 'Prima MP'} = ${prima}: la sección ${s} no corresponde al producto`);
            }
            rf.estado = await this.cotizadorPage.leerEstado();
            const visibles = rf.estado.secciones;
            if (visibles.join(',') !== secciones.join(',')) {
                throw new Error(`Secciones mostradas (${visibles.join(', ') || 'ninguna'}) no corresponden al producto "${fila.productos}" (${secciones.join(', ')})`);
            }
            if (normalizarTexto(fila.trabajosEnMina) === 'si' && !rf.estado.trabajosEnMina) throw new Error('La casilla Trabajos en Mina no quedó marcada');
            for (const s of secciones) await this.cotizadorPage.validarResultados(s); // si faltan resultados, la fila es Fallo
            await evidencia('Cálculo de primas y validación de resultados');

            // Generación de la cotización y número (REQ-8)
            await this.cotizadorPage.aceptar();
            // R-6 (a): validaciones que se pueden cerrar se registran; si la app no llega a pedir confirmación, no permite completar
            for (let i = 0; i < 3; i++) {
                if (!(await this.dialogo.esperar(environment.sctrTimeoutMs))) throw new Error('La aplicación no pidió confirmar la generación de la cotización');
                if (await this.dialogo.tieneBoton('Generar')) break;
                if (i === 2) throw new Error(`La aplicación no permite completar la cotización: ${await this.dialogo.texto()}`);
                await this.registrarValidaciones(rf, 'Aceptar');
            }
            if (!(await this.dialogo.tieneBoton('Generar'))) throw new Error('La aplicación no permite completar la cotización');
            await this.dialogo.pulsar('Generar', false);
            if (!(await this.dialogo.esperarOtroMensaje(/desea generar la cotizaci/i, environment.sctrTimeoutMs))) {
                throw new Error('La aplicación no mostró la pantalla final de la cotización');
            }
            const final = await this.dialogo.texto();
            const numero = /cotizaci[oó]n\s*N[°º]?\s*(\d+)/i.exec(final)?.[1];
            await evidencia('Generación de cotización y número');
            if (rf.estado.trabajosEnMina) {
                // REQ-8.2, Q47 (HU v14): el número es correcto; Éxito con observación si hay número Y mensaje de
                // pendiente de aprobación por el área técnica. Falta cualquiera de los dos → Fallo con captura.
                if (numero) rf.numeroCotizacion = numero; // se registra la cotización creada aunque la fila termine en Fallo
                if (!numero) throw new Error(`Con Trabajos en Mina no se obtuvo número de cotización. Mensaje: ${final}`);
                // La app usa varias redacciones: "pendiente de aprobación por el área técnica", "derivada a técnica … esperar la aprobación de la EPS y de PROTECTA"
                if (!/pendiente\s+de\s+aprobaci[oó]n[\s\S]*t[eé]cnica|deriv\w*\s+a\s+(?:la\s+)?(?:[aá]rea\s+)?t[eé]cnica/i.test(final)) {
                    throw new Error(`Con Trabajos en Mina no apareció el mensaje de pendiente de aprobación por el área técnica. Mensaje: ${final}`);
                }
                rf.observacion = `Pendiente de aprobación por el área técnica: ${final}`;
                rf.resultado = 'Éxito con observación';
            } else {
                if (!numero) throw new Error(`No se obtuvo número de cotización. Mensaje: ${final}`);
                rf.numeroCotizacion = numero;
                rf.resultado = 'Éxito';
            }
            if (await this.dialogo.tieneBoton('Cancelar')) await this.dialogo.pulsar('Cancelar'); // la emisión está fuera de alcance
            else if (await this.dialogo.estaVisible()) await this.dialogo.cerrar();
            return rf;
        } catch (e) {
            // Error dentro de la aplicación: captura del punto de fallo y mensaje cuando exista (REQ-11.1)
            rf.resultado = 'Fallo';
            const lineas = (e as Error).message.replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
            rf.causa = [lineas[0], lineas.find((l) => /^Locator:/.test(l))].filter(Boolean).join(' · ');
            rf.capturaFallo = await this.captura();
            // Valor que la aplicación no ofrece en su catálogo: se adjunta además la vista del desplegable abierto
            if (e instanceof OpcionNoDisponibleError && e.captura?.length) {
                rf.evidencias.push({ nombre: `Fila ${fila.indice} - Catálogo de la aplicación sin el valor de la fila`, imagen: e.captura });
            }
            if (await this.dialogo.estaVisible()) {
                rf.mensaje = await this.dialogo.texto();
                await this.page.keyboard.press('Escape');
            }
            return rf;
        }
    }

    /** R-6 (a): si la aplicación muestra un mensaje que se puede cerrar, se registra con captura y la fila sigue. */
    private async registrarValidaciones(rf: ResultadoFilaSctr, momento: string) {
        if (!(await this.dialogo.esperar(1500))) return;
        if (await this.dialogo.tieneBoton('Generar')) return; // es la confirmación, no una validación
        rf.validaciones.push({ momento, mensaje: await this.dialogo.texto(), captura: await this.captura() });
        await this.dialogo.cerrar();
        await this.cotizadorPage.esperarCarga();
    }

    /** Tras buscar: la razón social se completa y la app puede avisar del estado de cuenta (se cancela la descarga). */
    private async atenderAvisoContratante() {
        const aviso = await this.dialogo.esperar(8_000);
        if (aviso) {
            const texto = await this.dialogo.texto();
            if (/estado de cuenta/i.test(texto) && (await this.dialogo.tieneBoton('Cancelar'))) {
                await this.dialogo.pulsar('Cancelar');
            } else {
                throw new Error(`Mensaje de la aplicación al buscar el contratante: ${texto}`);
            }
        }
        await this.cotizadorPage.esperarCarga();
        if (!(await this.cotizadorPage.contratanteEncontrado())) throw new Error('Contratante no encontrado: la aplicación no completó la razón social');
    }

    private tarifarioDe(fila: FilaCotizacionSctr, seccion: SeccionSctr): string {
        return seccion === 'SALUD' ? fila.tarifarioSalud : fila.tarifarioPension;
    }

    /** Captura de página completa con tiempo máximo: si la app no deja capturar (se observó que fullPage puede colgarse), usa la vista visible. */
    private async captura(): Promise<Buffer> {
        try {
            return await this.page.screenshot({ fullPage: true, timeout: 15_000 });
        } catch {
            return this.page.screenshot({ timeout: 15_000 }).catch(() => Buffer.alloc(0));
        }
    }
}
