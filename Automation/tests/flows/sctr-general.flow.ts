import { Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { BaseFlow } from './base.flow';
import { CotizacionSctrFlow, ResultadoFilaSctr } from './cotizacion-sctr.flow';
import { SctrLoginPage } from '../pages/sctr-login.page';
import { SctrMenuPage } from '../pages/sctr-menu.page';
import { OpcionNoDisponibleError } from '../pages/sctr-cotizador.page';
import { environment } from '../support/environment';
import { ConsolaEjecucion, EstadoCaso } from '../support/consola';
import { esDerivadaATecnica, numeroDeCotizacion } from '../support/mensajes-cotizacion';
import { credencialesDeUsuario, claveUsuario } from '../support/sctr-general/usuarios';
import { FilaGeneralCotizacion, RUTA_SCTR_GENERAL, escribirNroCotizacion, leerCotizacionGeneral } from '../support/data/sctr-general.excel';

export type Evidencia = { nombre: string; imagen: Buffer };
export type ResultadoFilaGeneral = {
    fila: FilaGeneralCotizacion;
    /** Éxito | Éxito con observación | Fallo (casos que generan cotización); Validación ejecutada | Fallo (casos de validación). */
    veredicto: string;
    detalle?: string;
    numeroCotizacion?: string;
    escritoEnExcel: boolean;
    omitida?: string;
    base?: ResultadoFilaSctr;
    /** Evidencia previa a la ejecución de la fila: pantalla de ingreso al sistema, que muestra con qué usuario se ingresó. */
    evidenciasPrevias?: Evidencia[];
};
export type ResultadoEjecucionGeneral = {
    fechaHora: string;
    ruta: string;
    filas: ResultadoFilaGeneral[];
    erroresDeSesion: Array<{ usuario: string; causa: string; captura?: Buffer }>;
    evidencias: Evidencia[];
};

/** Carpeta con los archivos de prueba que se suben como sustento (1.pdf, 2.pdf, …). */
const CARPETA_UPLOAD = path.resolve(__dirname, '../resources/upload');
const LIMITE_COMENTARIO = 4000;

/** Lo que el caso pide hacer con el comentario y los archivos, deducido de "Nombre del Caso" y "Resultado esperado". */
function extrasDeLaFila(fila: FilaGeneralCotizacion) {
    const texto = `${fila.nombreCaso} ${fila.resultadoEsperado}`;
    const archivos = /sub[ae]n\s+(\d+)\s*pd?f?/i.exec(fila.resultadoEsperado)?.[1];
    return {
        archivos: archivos ? Number(archivos) : 0,
        eliminarUno: !!archivos && /elimin/i.test(fila.resultadoEsperado),
        comentario: /comentario|observaci/i.test(texto),
        comentarioMaximo: /m[aá]xim/i.test(fila.nombreCaso),
        propuestaSalud: fila.propuestaPrimaSalud,
        propuestaPension: fila.propuestaPrimaPension,
    };
}


/**
 * Flujo SCTR General: lee SCTR-General.xlsx y ejecuta la hoja "Cotización" REUTILIZANDO el flujo de SCTR-1
 * (CotizacionSctrFlow, sin modificarlo), agregando lo propio de este Excel:
 *  - Usuario por fila (SCTR_USER_<USUARIO> / SCTR_PASS_<USUARIO> del .env): una sesión por usuario, filas agrupadas por usuario.
 *  - Genera Cotizacion = NO: caso de validación; se llena el formulario, se pulsa "Generar" y se registra el mensaje final (sin anotar el número).
 *  - Nro Cotizacion: se escribe en el Excel apenas se crea cada cotización.
 *  - Una fila con Nro Cotizacion ya lleno no se vuelve a ejecutar (evita cotizaciones reales duplicadas).
 * Filtros opcionales por variable de entorno: SCTR_GENERAL_NROS ("CP-001,CP-007"), SCTR_GENERAL_USUARIO ("Comercial EPS"),
 * SCTR_GENERAL_REEJECUTAR=1 (vuelve a ejecutar filas que ya tienen número).
 */
export class SctrGeneralFlow extends BaseFlow {
    private readonly motor: CotizacionSctrFlow;
    private readonly loginPage: SctrLoginPage;
    private readonly menuPage: SctrMenuPage;
    resultado?: ResultadoEjecucionGeneral;
    private readonly consola = new ConsolaEjecucion('COTIZACIÓN');

    constructor(page: Page) {
        super(page);
        this.motor = new CotizacionSctrFlow(page);
        this.loginPage = new SctrLoginPage(page);
        this.menuPage = new SctrMenuPage(page);
    }

    async ejecutar(ruta = RUTA_SCTR_GENERAL): Promise<ResultadoEjecucionGeneral> {
        const r: ResultadoEjecucionGeneral = { fechaHora: new Date().toISOString(), ruta, filas: [], erroresDeSesion: [], evidencias: [] };
        this.resultado = r;
        this.consola.iniciar();
        this.page.setDefaultTimeout(environment.sctrTimeoutMs);
        // El aviso "estado de cuenta" (cliente con facturas pendientes) puede aparecer en cualquier momento y bloquea los clics:
        // se cancela la descarga automáticamente, igual que hace SCTR-1 al buscar el contratante.
        const avisoEstadoCuenta = this.page.getByRole('dialog').filter({ hasText: /estado de cuenta/i }).filter({ has: this.page.getByRole('button', { name: 'Cancelar' }) });
        await this.page.addLocatorHandler(
            avisoEstadoCuenta,
            // El aviso a veces se cierra solo mientras se hace clic: un clic fallido no debe tumbar la corrida
            async (aviso) => { await aviso.getByRole('button', { name: 'Cancelar' }).click({ timeout: 4_000 }).catch(() => undefined); },
            { times: 50 },
        );
        try {
            return await this.ejecutarGrupos(r, ruta);
        } finally {
            this.consola.total();
            // Si queda activo al terminar la prueba, un aviso tardío deja un clic interrumpido ("Test ended")
            await this.page.removeLocatorHandler(avisoEstadoCuenta).catch(() => undefined);
        }
    }

    private async ejecutarGrupos(r: ResultadoEjecucionGeneral, ruta: string): Promise<ResultadoEjecucionGeneral> {

        const todas = leerCotizacionGeneral(ruta);
        const nros = (process.env.SCTR_GENERAL_NROS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
        const usuarioFiltro = claveUsuario(process.env.SCTR_GENERAL_USUARIO ?? '');
        const reejecutar = process.env.SCTR_GENERAL_REEJECUTAR === '1';

        const pendientes: FilaGeneralCotizacion[] = [];
        for (const f of todas) {
            if (nros.length && !nros.includes(f.nro.toLowerCase())) continue;
            if (usuarioFiltro && claveUsuario(f.usuario) !== usuarioFiltro) continue;
            if (f.generaCotizacion && f.nroCotizacion && !reejecutar) {
                r.filas.push({ fila: f, veredicto: 'Omitida', omitida: `ya tiene Nro Cotizacion ${f.nroCotizacion}`, escritoEnExcel: false });
                continue;
            }
            pendientes.push(f);
        }
        const omitidas = r.filas.filter((f) => f.omitida);
        omitidas.forEach(() => this.consola.omitido());
        if (omitidas.length) {
            console.log(`Ya tienen Nro Cotizacion en el Excel, se omiten (${omitidas.length}): ${omitidas.map((f) => f.fila.nro).join(', ')}`
                + '\nPara volver a cotizarlas (crea cotizaciones nuevas y sobrescribe el número): npm run test:sctr-general:todos');
        }

        // Una sesión por usuario, en el orden en que aparece cada usuario en el Excel
        const grupos = new Map<string, FilaGeneralCotizacion[]>();
        for (const f of pendientes) grupos.set(claveUsuario(f.usuario), [...(grupos.get(claveUsuario(f.usuario)) ?? []), f]);

        let sesionAbierta = false;
        for (const [clave, filas] of grupos) {
            const nombre = filas[0].usuario || '(por defecto)';
            if (sesionAbierta) await this.cerrarSesion();
            sesionAbierta = false;
            let capturaIngreso: Buffer | undefined;
            try {
                const credenciales = credencialesDeUsuario(filas[0].usuario);
                await this.loginPage.abrir();
                await this.loginPage.ingresarCredenciales(credenciales.usuario, credenciales.contrasena);
                const login = await this.loginPage.esperarResultado(environment.sctrTimeoutMs);
                if (login !== 'ok') throw new Error(`credencial inválida. ${await this.loginPage.textoMensajeError()}`.trim());
                await this.menuPage.validarSesionIniciada();
                sesionAbierta = true;
                // Espera a que termine la pantalla de carga: sin esto la captura sale atenuada con el spinner encima
                await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
                await this.page.locator('div.loadingScreen').first().waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
                capturaIngreso = await this.captura();
                r.evidencias.push({ nombre: `Inicio de sesión - ${nombre}`, imagen: capturaIngreso });
            } catch (e) {
                const causa = `Error de autenticación del usuario "${nombre}" (${clave || 'SCTR_USER'}): ${(e as Error).message.split('\n')[0]}`;
                r.erroresDeSesion.push({ usuario: nombre, causa, captura: await this.captura() });
                const previas = [{ nombre: `Ingreso al sistema (usuario ${nombre}) - fallo de autenticación`, imagen: await this.captura() }];
                for (const f of filas) this.consola.caso(f.nro, 'FAIL', 0, causa);
                for (const f of filas) r.filas.push({ fila: f, veredicto: 'Fallo', detalle: causa, escritoEnExcel: false, evidenciasPrevias: previas });
                continue;
            }
            for (const f of filas) {
                this.consola.iniciaCaso(f.nro, `usuario ${nombre}`);
                const inicio = Date.now();
                const res = await this.procesar(f, ruta);
                const estado: EstadoCaso = res.veredicto === 'Fallo' ? 'FAIL' : f.generaCotizacion ? 'PASS' : 'VALIDACION';
                const dato = [res.numeroCotizacion && `N° ${res.numeroCotizacion}`, res.detalle].filter(Boolean).join(' · ');
                this.consola.caso(f.nro, estado, Date.now() - inicio, dato);
                // Cada CP lleva la pantalla de ingreso al sistema: es lo que evidencia con qué usuario se ejecutó
                if (capturaIngreso) res.evidenciasPrevias = [{ nombre: `Ingreso al sistema (usuario ${nombre})`, imagen: capturaIngreso }];
                r.filas.push(res);
            }
        }
        r.filas.sort((a, b) => a.fila.filaExcel - b.fila.filaExcel);
        return r;
    }

    /** Ejecuta una fila con el flujo de SCTR-1. Si no genera cotización, bloquea el botón "Generar" del diálogo de confirmación. */
    private async procesar(fila: FilaGeneralCotizacion, ruta: string): Promise<ResultadoFilaGeneral> {
        // El flujo de SCTR-1 expone procesarFila como privado; se usa por corchetes para no modificar ese archivo.
        const procesarFila = (f: FilaGeneralCotizacion) => this.motor['procesarFila'](f);
        let base: ResultadoFilaSctr;
        const mensajesValidacion: string[] = [];
        // Comentario y archivos de sustento: el flujo de SCTR-1 no los conoce; se hacen justo antes de pulsar "Aceptar"
        const extras = await this.prepararExtras(fila);
        if (fila.generaCotizacion) {
            // Guarda el último texto que muestra la aplicación: permite reconocer "derivada a técnica" en el mensaje final
            const dlg = this.motor['dialogo'];
            const textoOriginal = dlg.texto.bind(dlg);
            const textos: string[] = [];
            dlg.texto = async () => { const t = await textoOriginal(); if (t) textos.push(t); return t; };
            try { base = await procesarFila(fila); } finally { dlg.texto = textoOriginal; }
            const derivada = textos.filter((t) => esDerivadaATecnica(t) || /t[eé]cnica|aprobaci[oó]n de la EPS|esperar la aprobaci[oó]n|pendiente de aprobaci[oó]n/i.test(t)).pop();
            if (/deriv\w*\s+a\s+t[eé]cnica/i.test(fila.resultadoEsperado) && base.numeroCotizacion) {
                if (derivada) {
                    base.observacion = `Mensaje de derivación/aprobación: ${derivada}`;
                    if (base.resultado === 'Éxito') base.resultado = 'Éxito con observación';
                } else {
                    base.observacion = 'Se esperaba "derivada a técnica" pero la aplicación no mostró ningún mensaje de derivación ni de aprobación pendiente en la pantalla final';
                }
            }
            // La app a veces se cuelga o no carga un tarifario (sobre todo en la primera fila tras iniciar sesión). Si la falla
            // ocurre antes del cálculo (paso previo a Aceptar/Generar) no se pudo crear nada: reintentar una vez es seguro.
            if (base.resultado === 'Fallo' && !base.numeroCotizacion && !base.evidencias.some((e) => /Cálculo de primas/.test(e.nombre)) && /Timeout|toBeHidden|no muestra el Tarifario/i.test(base.causa ?? '')) {
                await this.page.reload().catch(() => undefined);
                base = await procesarFila(fila);
                if (base.resultado === 'Fallo') base.notas.push('Falló también en el reintento automático del primer paso');
            }
            // Error de la aplicación que puede pasar (mensaje de validación, "Operación no válida" al guardar): se pulsa OK y se vuelve a
            // realizar la fila desde el menú (hasta 2 reintentos). Solo si no se creó cotización, para no duplicar.
            const errorDeLaApp = /Operaci[oó]n no v[aá]lida|InvalidOperation|no pidi[oó] confirmar|no permite completar|Debe ingresar|calcular nuevamente/i;
            for (let intento = 2; intento <= 3 && base.resultado === 'Fallo' && !base.numeroCotizacion && errorDeLaApp.test(`${base.causa ?? ''} ${base.mensaje ?? ''}`); intento++) {
                const previo = base;
                const motivo = (previo.mensaje || previo.causa || '').slice(0, 160);
                await this.motor['dialogo'].cerrar().catch(() => this.page.keyboard.press('Escape').catch(() => undefined));
                base = await procesarFila(fila);
                const anteriores = [
                    ...previo.evidencias.map((e) => ({ nombre: /^Intento \d/.test(e.nombre) ? e.nombre : `Intento ${intento - 1} - ${e.nombre}`, imagen: e.imagen })),
                    ...previo.validaciones.map((v) => ({ nombre: `Intento ${intento - 1} - Validación (${v.momento})`, imagen: v.captura })),
                    ...(previo.capturaFallo ? [{ nombre: `Intento ${intento - 1} - Captura del punto de fallo`, imagen: previo.capturaFallo }] : []),
                ];
                base.evidencias.unshift(...anteriores);
                base.notas.push(`Intento ${intento - 1} falló por un error de la aplicación (${motivo}); se pulsó OK y se repitió la fila (intento ${intento})`);
            }
        } else {
            // Caso de validación: llega hasta "Generar", lo pulsa y registra el mensaje final de la aplicación; ahí termina el caso.
            const dialogo = this.motor['dialogo'];
            const textoOriginal = dialogo.texto.bind(dialogo);
            dialogo.texto = async () => { const t = await textoOriginal(); if (t) mensajesValidacion.push(t); return t; };
            try {
                base = await procesarFila(fila);
            } finally {
                dialogo.texto = textoOriginal;
            }
        }

        extras.restaurar();
        // Las capturas de propuesta/comentario/archivos van antes de la de "Generación de cotización", que es el último paso
        const posGeneracion = base.evidencias.findIndex((e) => /Generación de cotización/.test(e.nombre));
        base.evidencias.splice(posGeneracion >= 0 ? posGeneracion : base.evidencias.length, 0, ...extras.evidencias);
        base.notas.push(...extras.notas);

        // Fila que el framework descartó (celdas vacías) o que falló sin capturar nada: se ejecuta lo que sí trae el Excel contra la
        // aplicación (sin calcular ni generar) para evidenciar el mensaje que muestra. Ningún CP queda sin captura.
        if (!base.evidencias.length && !base.capturaFallo && !base.validaciones.length) await this.explorarEnPantalla(fila, base);

        // Si la app muestra un aviso previo (p. ej. "estado de cuenta") el flujo de SCTR-1 puede leer ese texto en lugar del
        // mensaje final y no captura el número aunque la cotización SÍ se creó. Se recupera del mensaje final de la aplicación.
        if (fila.generaCotizacion && base.resultado === 'Fallo' && !base.numeroCotizacion) {
            const creada = /se ha generado correctamente/i.test((base.mensaje ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')) ? numeroDeCotizacion(base.mensaje ?? '') : undefined;
            if (creada) {
                base.numeroCotizacion = creada;
                base.resultado = 'Éxito con observación';
                base.observacion = 'Número tomado del mensaje final: la aplicación mostró antes un aviso (estado de cuenta) y el flujo no lo capturó';
                base.causa = undefined;
            }
        }
        const res: ResultadoFilaGeneral = { fila, veredicto: base.resultado, numeroCotizacion: base.numeroCotizacion, escritoEnExcel: false, base };
        if (!fila.generaCotizacion) {
            // Validación: si llegó hasta Generar, el flujo lo pulsó; se registra el mensaje final de la aplicación (compáralo con el
            // Resultado esperado). Si la app la frenó antes, se registra su mensaje de validación. El número NO se anota en el Excel.
            res.veredicto = 'Validación ejecutada';
            res.detalle = [
                base.numeroCotizacion && `La aplicación generó la cotización N° ${base.numeroCotizacion} (no se anota en el Excel)`,
                base.numeroCotizacion && mensajesValidacion.length && `Mensaje final: ${mensajesValidacion[mensajesValidacion.length - 1]}`,
                base.mensaje && `Mensaje de la aplicación: ${base.mensaje}`,
                base.validaciones.length && `Validaciones: ${base.validaciones.map((v) => v.mensaje).join(' / ')}`,
                base.causa && `Causa: ${base.causa}`].filter(Boolean).join(' · ');
            return res;
        }
        const ultimoPaso = base.evidencias[base.evidencias.length - 1]?.nombre.replace(/^Fila \d+ - /, '');
        res.detalle = [base.observacion, base.causa, base.mensaje && `Mensaje: ${base.mensaje}`,
            base.resultado === 'Fallo' && `Último paso completado: ${ultimoPaso ?? '(ninguno)'}`].filter(Boolean).join(' · ') || undefined;
        // Fila en Fallo: el Excel no debe conservar un número (ni el de una corrida anterior ni uno obtenido a medias): queda en blanco.
        // El número, si la app llegó a crearlo, queda igual en el detalle del reporte.
        const fallo = base.resultado === 'Fallo';
        if (fallo && base.numeroCotizacion) res.detalle = `${res.detalle ? res.detalle + ' · ' : ''}La app llegó a crear la cotización N° ${base.numeroCotizacion}, pero la fila falló: no se anotó en el Excel`;
        if (base.numeroCotizacion || (fallo && fila.nroCotizacion)) {
            try {
                escribirNroCotizacion(fila.filaExcel, fallo ? '' : base.numeroCotizacion!, ruta);
                res.escritoEnExcel = true;
            } catch (e) {
                // Excel abierto/bloqueado: el número no se pierde (queda en el reporte y en reports/sctr/cotizaciones-creadas.csv)
                res.detalle = `${res.detalle ? res.detalle + ' · ' : ''}No se pudo escribir en el Excel (¿está abierto?): ${(e as Error).message}`;
            }
        }
        return res;
    }

    /** Engancha en "Aceptar" el comentario y la carga de PDF que pide la fila; devuelve evidencias/notas y cómo deshacer el enganche. */
    private async prepararExtras(fila: FilaGeneralCotizacion) {
        const e = extrasDeLaFila(fila);
        const salida = { evidencias: [] as Array<{ nombre: string; imagen: Buffer }>, notas: [] as string[], restaurar: () => undefined as void };
        if (!e.archivos && !e.comentario && !e.propuestaSalud && !e.propuestaPension) return salida;
        const cotizador = this.motor['cotizadorPage'];
        const calcularOriginal = cotizador.calcular.bind(cotizador);
        // Propuesta (%) de las tablas SCTR: la app la habilita al calcular; se ingresa y luego el flujo sigue hasta Aceptar
        cotizador.calcular = async () => {
            await calcularOriginal();
            for (const [seccion, valor] of [['SALUD', e.propuestaSalud], ['PENSIÓN', e.propuestaPension]] as const) {
                if (!valor) continue;
                if (!(await cotizador.seccionesVisibles()).includes(seccion)) {
                    salida.notas.push(`No se ingresó Propuesta (%) ${seccion} = ${valor}: la sección no corresponde al producto`);
                    continue;
                }
                const categorias = await cotizador.ingresarPropuestaPorcentaje(seccion, valor);
                salida.notas.push(`Propuesta (%) ${seccion} = ${valor} en ${categorias.join(', ')}`);
            }
            await evidencia(`Propuesta (%) ingresada en las tablas (Salud ${e.propuestaSalud || '-'} / Pensión ${e.propuestaPension || '-'})`);
        };
        const original = cotizador.aceptar.bind(cotizador);
        const evidencia = async (nombre: string) => salida.evidencias.push({ nombre: `Fila ${fila.indice} - ${nombre}`, imagen: await this.captura() });
        cotizador.aceptar = async () => {
            if (e.comentario) {
                const base = 'El ingreso de datos es correcto. ';
                const texto = e.comentarioMaximo ? base.repeat(Math.ceil((LIMITE_COMENTARIO + 100) / base.length)).slice(0, LIMITE_COMENTARIO + 100) : base.trim();
                const quedo = await cotizador.escribirComentario(texto);
                salida.notas.push(e.comentarioMaximo
                    ? `Comentario: se escribieron ${texto.length} caracteres y la aplicación dejó ${quedo.length} (límite ${LIMITE_COMENTARIO})`
                    : `Comentario ingresado: "${quedo}"`);
                await evidencia(e.comentarioMaximo ? `Comentario con el máximo de caracteres (${quedo.length})` : 'Comentario ingresado en observaciones');
            }
            if (e.archivos) {
                const rutas = Array.from({ length: e.archivos }, (_, i) => path.join(CARPETA_UPLOAD, `${i + 1}.pdf`));
                const faltan = rutas.filter((r) => !fs.existsSync(r));
                if (faltan.length) throw new Error(`Faltan archivos de prueba en ${CARPETA_UPLOAD}: ${faltan.map((f) => path.basename(f)).join(', ')}`);
                await cotizador.subirArchivos(rutas);
                salida.notas.push(`Archivos cargados (${e.archivos}): ${(await cotizador.nombresArchivosCargados()).join(', ')}`);
                await evidencia(`Archivos de sustento cargados (${e.archivos})`);
                if (e.eliminarUno) {
                    const nombre = (await cotizador.nombresArchivosCargados())[0];
                    await cotizador.eliminarArchivo(nombre);
                    salida.notas.push(`Se eliminó ${nombre}; quedan: ${(await cotizador.nombresArchivosCargados()).join(', ')}`);
                    await evidencia(`Archivo ${nombre} eliminado de la lista`);
                }
            }
            return original();
        };
        salida.restaurar = () => { cotizador.aceptar = original; cotizador.calcular = calcularOriginal; };
        return salida;
    }

    /** Reproduce en la aplicación los datos disponibles de la fila (contratante, oficina, producto) y captura cada paso y mensaje. */
    private async explorarEnPantalla(fila: FilaGeneralCotizacion, base: ResultadoFilaSctr) {
        const cotizador = this.motor['cotizadorPage'];
        const dialogo = this.motor['dialogo'];
        const evidencia = async (nombre: string, imagen?: Buffer) =>
            base.evidencias.push({ nombre: `Fila ${fila.indice} - ${nombre}`, imagen: imagen?.length ? imagen : await this.captura() });
        /** Captura el mensaje de la aplicación y lo cierra sin aceptar acciones (si hay "Cancelar" lo usa: "Aceptar" descargaría el estado de cuenta). */
        const mensajeDeLaApp = async (momento: string) => {
            if (!(await dialogo.estaVisible().catch(() => false))) return false;
            const texto = (await dialogo.texto().catch(() => '')).trim();
            await evidencia(`Mensaje de la aplicación ${momento}`);
            base.mensaje = [base.mensaje, texto].filter(Boolean).join(' / ');
            if (await dialogo.tieneBoton('Cancelar').catch(() => false)) await dialogo.pulsar('Cancelar').catch(() => undefined);
            else await dialogo.cerrar().catch(() => this.page.keyboard.press('Escape'));
            return true;
        };
        /** Caso de descarga del estado de cuenta: pulsa "Aceptar" y captura el mensaje (o error) que la aplicación muestre después. */
        const descargarEstadoDeCuenta = async () => {
            const texto = (await dialogo.texto().catch(() => '')).trim();
            await evidencia('Mensaje de la aplicación al buscar el contratante (antes de descargar)');
            base.mensaje = [base.mensaje, texto].filter(Boolean).join(' / ');
            const descarga = this.page.waitForEvent('download', { timeout: 12_000 }).then(() => true, () => false);
            await dialogo.pulsar('Aceptar', false);
            const otroMensaje = await dialogo.esperarOtroMensaje(/descargar su Estado de Cuenta/i, 12_000);
            if (otroMensaje) {
                const resultado = (await dialogo.texto().catch(() => '')).trim();
                await evidencia('Mensaje de la aplicación tras pulsar descargar el Estado de Cuenta');
                base.mensaje = [base.mensaje, resultado].filter(Boolean).join(' / ');
                await dialogo.cerrar().catch(() => this.page.keyboard.press('Escape'));
            } else {
                await evidencia('Pantalla tras pulsar descargar el Estado de Cuenta (sin mensaje)');
            }
            base.notas.push(await descarga ? 'Al pulsar descargar la aplicación inició una descarga' : 'Al pulsar descargar la aplicación no inició ninguna descarga');
        };
        try {
            await this.menuPage.irACotizar();
            await cotizador.esperarListo();
            await evidencia(`Cotizador antes de ingresar datos (${fila.tipoDocumento || 'sin tipo de documento'} ${fila.nroDocumento || 'vacío'})`);

            if (fila.tipoDocumento) {
                // El aviso de la aplicación (p. ej. facturas pendientes) a veces se cierra solo en ~1 s: un vigía lo captura en el
                // instante en que aparece. Si no queda abierto (hace falta para pulsar Cancelar/descargar) se reintenta (máx. 3 intentos).
                let hubo = false;
                const vistos: Array<{ texto: string; imagen: Buffer }> = [];
                for (let intento = 1; intento <= 3 && !hubo; intento++) {
                    if (intento > 1) {
                        // No se recarga la página (se pierde la sesión): se vuelve a entrar al cotizador desde el menú
                        await this.menuPage.irACotizar();
                        await cotizador.esperarListo();
                    }
                    let vigilando = true;
                    const vigia = (async () => {
                        while (vigilando) {
                            if (await dialogo.estaVisible().catch(() => false)) {
                                const texto = await dialogo.texto().catch(() => '');
                                if (texto && !vistos.some((v) => v.texto === texto)) {
                                    vistos.push({ texto, imagen: await this.page.screenshot({ timeout: 5_000 }).catch(() => Buffer.alloc(0)) });
                                }
                            }
                            await this.page.waitForTimeout(120).catch(() => undefined);
                        }
                    })();
                    try {
                        await cotizador.buscarContratante(fila.tipoDocumento, fila.nroDocumento);
                    } catch (e) {
                        base.notas.push(`Búsqueda del contratante (intento ${intento}): ${(e as Error).message.split('\n')[0]}`);
                    }
                    hubo = await dialogo.esperar(intento === 1 ? 8_000 : 6_000).catch(() => false);
                    vigilando = false;
                    await vigia;
                    if (hubo && intento > 1) base.notas.push(`El mensaje de la aplicación quedó abierto en el intento ${intento} de la búsqueda`);
                }
                // El mensaje apareció pero la aplicación lo cerró sola: queda la captura tomada al aparecer
                if (!hubo && vistos.length) {
                    await evidencia('Mensaje de la aplicación al buscar el contratante (se cerró automáticamente)', vistos[0].imagen);
                    base.mensaje = [base.mensaje, ...vistos.map((v) => v.texto)].filter(Boolean).join(' / ');
                    base.notas.push('La aplicación cerró el mensaje por sí sola; no fue posible pulsar sus botones');
                }
                if (hubo && /descarg/i.test(fila.resultadoEsperado) && (await dialogo.tieneBoton('Aceptar'))) await descargarEstadoDeCuenta();
                else if (hubo) await mensajeDeLaApp('al buscar el contratante');
                else if (!vistos.length) await evidencia('Resultado de la búsqueda del contratante (la aplicación no mostró mensaje)');
                await cotizador.esperarCarga().catch(() => undefined);
                if (await cotizador.contratanteEncontrado().catch(() => false)) await evidencia('Contratante cargado en el cotizador');
            }
            if (fila.oficina && (await cotizador.contratanteEncontrado())) {
                try { await cotizador.seleccionarOficina(fila.oficina); } catch (e) {
                    await evidencia('Oficina no disponible en la aplicación', e instanceof OpcionNoDisponibleError ? e.captura : undefined);
                    base.notas.push(`Oficina: ${(e as Error).message.split('\n')[0]}`);
                }
                if (fila.productos) {
                    try { await cotizador.seleccionarProducto(fila.productos); await evidencia(`Producto "${fila.productos}" seleccionado`); } catch (e) {
                        await evidencia(`Producto "${fila.productos}" no disponible en la aplicación`, e instanceof OpcionNoDisponibleError ? e.captura : undefined);
                        base.notas.push(`Producto: ${(e as Error).message.split('\n')[0]}`);
                    }
                }
                await mensajeDeLaApp('tras seleccionar oficina/producto');
            }
        } catch (e) {
            base.notas.push(`Exploración en pantalla: ${(e as Error).message.split('\n')[0]}`);
        } finally {
            await mensajeDeLaApp('pendiente').catch(() => undefined);
            if (!base.evidencias.length) await evidencia('Estado de la pantalla al procesar la fila');
        }
    }

    private async cerrarSesion() {
        const boton = this.page.getByRole('button', { name: 'Cerrar sesión' });
        if (await boton.isVisible().catch(() => false)) {
            await boton.click().catch(() => undefined);
            await this.page.waitForURL(/\/login\/?$/, { timeout: 15_000 }).catch(() => undefined);
        }
        if (!/\/login\/?$/.test(this.page.url())) {
            // Respaldo: descarta la sesión local
            await this.page.context().clearCookies();
            await this.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }).catch(() => undefined);
        }
    }

    private async captura(): Promise<Buffer> {
        return this.page.screenshot({ fullPage: true, timeout: 15_000 }).catch(() => this.page.screenshot({ timeout: 15_000 }).catch(() => Buffer.alloc(0)));
    }
}
