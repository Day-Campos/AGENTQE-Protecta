import { Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { BaseFlow } from './base.flow';
import { SctrLoginPage } from '../pages/sctr-login.page';
import { SctrMenuPage } from '../pages/sctr-menu.page';
import { SctrEmisionPage, EstadoCotizacion } from '../pages/sctr-emision.page';
import { environment } from '../support/environment';
import { claveUsuario, credencialesDeUsuario } from '../support/sctr-general/usuarios';
import { ConsolaEjecucion, EstadoCaso } from '../support/consola';
import {
    FilaGeneralEmision, RUTA_SCTR_GENERAL, escribirPolizas, cotizacionesNaranjas, leerCotizacionGeneral, leerEmisionGeneral, resolverUsuariosEmision,
} from '../support/data/sctr-general.excel';

export type Evidencia = { nombre: string; imagen: Buffer };
export type ResultadoFilaEmision = {
    fila: FilaGeneralEmision;
    /** Éxito | Éxito con observación | Fallo | Omitida */
    veredicto: string;
    detalle?: string;
    polizaSalud?: string;
    polizaPension?: string;
    estadoCotizacion?: EstadoCotizacion;
    escritoEnExcel: boolean;
    omitida?: string;
    evidencias: Evidencia[];
    notas: string[];
};
export type ResultadoEjecucionEmision = {
    fechaHora: string;
    ruta: string;
    filas: ResultadoFilaEmision[];
    erroresDeSesion: Array<{ usuario: string; causa: string; captura?: Buffer }>;
    evidencias: Evidencia[];
};

/** Trama que se sube en "Carga de planilla" (TRAMA 1). Se puede cambiar con SCTR_EMISION_TRAMA. */
const TRAMA = process.env.SCTR_EMISION_TRAMA
    ? path.resolve(process.env.SCTR_EMISION_TRAMA)
    : path.resolve(__dirname, '../resources/upload/TRAMA 1.xlsx');

const MEDIOS_DE_PAGO: Record<string, 'credito' | 'cash' | 'transferencia'> = {
    credito: 'credito',
    directo: 'credito',
    cash: 'cash',
    transferencia: 'transferencia',
};
/** Botón afirmativo cualquiera (nunca Cancelar/No). */
// Nunca descargar: ante "existen errores en la trama" la app ofrece descargar el archivo de errores; no se descarga, se cierra el aviso
const CUALQUIER_BOTON_AFIRMATIVO = /^(?!\s*(cancelar|no)\s*$)(?![\s\S]*(descarg|download|exportar))[\s\S]+/i;
// La plataforma de QA falla a ratos al leer la trama ("Hubo un error al leer el excel"): se reintenta hasta 5 veces
const MAX_INTENTOS_TRAMA = 5;
const BOTON_CERRAR_AVISO = /^\s*(aceptar|ok|cerrar|entendido|continuar)\s*$/i;
/** Clasifica números de póliza por prefijo (observado en QA): Salud empieza en 5…, Pensión en 4… (con Salud) o 2… (solo Pensión). */
function clasificarPolizas(numeros: string[]): { polizaSalud?: string; polizaPension?: string } {
    const unicos = [...new Set(numeros.map((n) => (/\d{6,}/.exec(n) ?? [''])[0]).filter(Boolean))];
    return { polizaSalud: unicos.find((n) => n.startsWith('5')), polizaPension: unicos.find((n) => !n.startsWith('5')) };
}
const sinTildes = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/**
 * Flujo SCTR General - Emisión: lee la hoja "Emisión" de SCTR-General.xlsx y, por cada fila con Nro Cotizacion:
 *   buscar cotización → Tipo Renovación → subir TRAMA 1 y VALIDAR → modalidad de facturación (anticipada | RMV + acumulada/mixta)
 *   → PROCESAR → forma de pago (Crédito/Directo | Cash | Transferencia | ninguna).
 * Resultado: si emite, se leen y escriben los Nro Poliza Salud/Pension en el Excel; si no emite (cash/transferencia) se
 * verifica en Consulta de Cotización el estado y el sombreado esperado. Una sesión por usuario (el de la cotización de origen).
 * Filtros por entorno: SCTR_GENERAL_NROS ("CP-050,CP-053"), SCTR_GENERAL_USUARIO, SCTR_EMISION_REEJECUTAR=1, SCTR_EMISION_TRAMA.
 */
/** Verde PASS = emitió; amarillo VALIDACIÓN = fila que no emite (Genera Emision NO: cash/transferencia) o de validación; rojo FAIL = falló. */
function estadoEmision(res: { veredicto: string; fila: { generaEmision: boolean; tipoPrueba: string } }): EstadoCaso {
    if (/fall/i.test(res.veredicto)) return 'FAIL';
    return !res.fila.generaEmision || /valid/i.test(res.fila.tipoPrueba) ? 'VALIDACION' : 'PASS';
}

export class SctrEmisionFlow extends BaseFlow {
    // No readonly: si una fila se cuelga se reemplaza la pestaña (ver reiniciarPagina)
    private loginPage: SctrLoginPage;
    private menuPage: SctrMenuPage;
    private emision: SctrEmisionPage;
    resultado?: ResultadoEjecucionEmision;
    /** Textos de los avisos informativos (solo OK/Aceptar) que se cerraron automáticamente. */
    private avisosCerrados: string[] = [];

    constructor(page: Page) {
        super(page);
        this.loginPage = new SctrLoginPage(page);
        this.menuPage = new SctrMenuPage(page);
        this.emision = new SctrEmisionPage(page);
    }

    /**
     * Cualquier aviso informativo (ventana cuyo único botón es OK/Aceptar) que aparezca mientras se hace otra acción se cierra al
     * instante: si no, tapa los botones y los clics fallan por timeout. Su texto se guarda (validación de trama, pólizas) para no perderlo.
     */
    private async instalarCierreAvisos(page: Page) {
        const aviso = page.locator('[role="dialog"], .swal2-popup, .modal.show .modal-content').filter({ visible: true })
            .filter({ has: page.locator('button, a.btn, input[type="button"]').filter({ hasText: /^\s*(ok|aceptar)\s*$/i }) });
        await page.addLocatorHandler(aviso, async (v) => {
            const botones = (await v.locator('button, a.btn, input[type="button"]').filter({ visible: true }).allInnerTexts().catch(() => [] as string[])).map((t) => t.trim()).filter(Boolean);
            // Solo avisos informativos: si ofrece otras opciones (Continuar, Cancelar, medios de pago) lo atiende el flujo
            if (!botones.length || botones.some((b) => !/^(ok|aceptar)$/i.test(b))) return;
            const texto = ((await v.innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
            await v.locator('button, a.btn, input[type="button"]').filter({ hasText: /^\s*(ok|aceptar)\s*$/i }).first().click({ timeout: 3_000 }).catch(() => undefined);
            if (texto) {
                this.avisosCerrados.push(texto);
                this.consola.detalle('-', `aviso cerrado automáticamente: ${texto.slice(0, 200)}`);
            }
        }, { noWaitAfter: true });
    }

    async ejecutar(ruta = RUTA_SCTR_GENERAL): Promise<ResultadoEjecucionEmision> {
        const r: ResultadoEjecucionEmision = { fechaHora: new Date().toISOString(), ruta, filas: [], erroresDeSesion: [], evidencias: [] };
        this.resultado = r;
        this.consola.iniciar();
        this.page.setDefaultTimeout(environment.sctrTimeoutMs);
        await this.instalarCierreAvisos(this.page);
        if (!fs.existsSync(TRAMA)) throw new Error(`No existe la trama de emisión: ${TRAMA}`);

        const nros = (process.env.SCTR_GENERAL_NROS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
        const usuarioFiltro = claveUsuario(process.env.SCTR_GENERAL_USUARIO ?? '');
        const reejecutar = process.env.SCTR_EMISION_REEJECUTAR === '1';
        const todas = resolverUsuariosEmision(leerEmisionGeneral(ruta), leerCotizacionGeneral(ruta));

        const naranjas = cotizacionesNaranjas(ruta);
        const pendientes: FilaGeneralEmision[] = [];
        for (const f of todas) {
            const omitir = (motivo: string) => r.filas.push({ fila: f, veredicto: 'Omitida', omitida: motivo, escritoEnExcel: false, evidencias: [], notas: [] });
            if (nros.length && !nros.includes(f.nro.toLowerCase())) continue;
            if (usuarioFiltro && claveUsuario(f.usuario) !== usuarioFiltro) continue;
            if (!f.nroCotizacion) { omitir('sin Nro Cotizacion (ejecuta primero la hoja Cotización)'); continue; }
            if (naranjas.has(f.nroCotizacion)) { omitir(`la cotización ${f.nroCotizacion} está pintada de naranja en Cotización: no se usa en emisión`); continue; }
            if (f.generaEmision && (f.polizaSalud || f.polizaPension) && !reejecutar) { omitir(`ya tiene póliza ${[f.polizaSalud, f.polizaPension].filter(Boolean).join(' / ')}`); continue; }
            pendientes.push(f);
        }

        const grupos = new Map<string, FilaGeneralEmision[]>();
        for (const f of pendientes) grupos.set(claveUsuario(f.usuario), [...(grupos.get(claveUsuario(f.usuario)) ?? []), f]);

        let sesionAbierta = false;
        for (const [clave, filas] of grupos) {
            const nombre = filas[0].usuario || '(por defecto)';
            if (sesionAbierta) await this.cerrarSesion();
            sesionAbierta = false;
            let ingreso: Buffer | undefined;
            try {
                // Plataforma lenta en el login (no sale de /login): se reintenta hasta 3 veces; una credencial inválida no se reintenta
                for (let intentoLogin = 1; ; intentoLogin++) {
                    // Un login colgado en /login no se destraba esperando: 25 s por intento (el último con el tiempo completo) y se reintenta enseguida
                    try { ingreso = await this.iniciarSesion(filas[0].usuario, intentoLogin < 3 ? 25_000 : environment.sctrTimeoutMs); break; } catch (e) {
                        const msg = (e as Error).message.split('\n')[0];
                        if (intentoLogin >= 3 || /credencial inv[aá]lida/i.test(msg)) throw e;
                        this.consola.detalle('-', `login del usuario ${nombre} intento ${intentoLogin} falló (${msg.slice(0, 150)}); se reintenta`);
                        await this.page.waitForTimeout(2_000);
                    }
                }
                sesionAbierta = true;
            } catch (e) {
                const causa = `Error de autenticación del usuario "${nombre}" (${clave || 'SCTR_USER'}): ${(e as Error).message.split('\n')[0]}`;
                const captura = await this.captura();
                r.erroresDeSesion.push({ usuario: nombre, causa, captura });
                for (const f of filas) r.filas.push({ fila: f, veredicto: 'Fallo', detalle: causa, escritoEnExcel: false, evidencias: [{ nombre: `Ingreso al sistema (usuario ${nombre}) - fallo de autenticación`, imagen: captura }], notas: [] });
                continue;
            }
            for (const f of filas) {
                const inicio = Date.now();
                this.consola.iniciaCaso(f.nro, `cotización ${f.nroCotizacion} · pago ${f.formaPago || '-'}`);
                let res = await this.procesarConLimite(f, ruta);
                // Error de plataforma sin póliza: se reintenta la fila completa una vez (si la emisión sí ocurrió, la app dirá "ya emitida")
                const errorPlataforma = /error con el servidor|error al leer el excel|al validar la trama|no recarg[oó]|plataforma lenta|bloquead|Timeout|superó el límite|no termin[oó] de cargar|No apareci[oó] la pantalla/i;
                if (res.veredicto === 'Fallo' && !res.polizaSalud && !res.polizaPension && errorPlataforma.test(res.detalle ?? '')) {
                    this.log(f, `fallo de plataforma (${(res.detalle ?? '').slice(0, 120)}); se reintenta la fila completa`);
                    const previo = res;
                    res = await this.procesarConLimite(f, ruta);
                    res.notas.unshift(`Reintento de la fila por error de plataforma en el primer intento: ${previo.detalle}`);
                    res.evidencias.unshift(...previo.evidencias.map((e) => ({ ...e, nombre: `Intento 1 - ${e.nombre}` })));
                }
                const pol = [res.polizaSalud && `Salud ${res.polizaSalud}`, res.polizaPension && `Pensión ${res.polizaPension}`].filter(Boolean).join(' / ');
                this.consola.caso(f.nro, estadoEmision(res), Date.now() - inicio, res.veredicto === 'Fallo' ? res.detalle : pol || res.detalle);
                if (ingreso) res.evidencias.unshift({ nombre: `Ingreso al sistema (usuario ${nombre})`, imagen: ingreso });
                r.filas.push(res);
            }
        }
        r.filas.sort((a, b) => a.fila.filaExcel - b.fila.filaExcel);
        for (const f of r.filas) if (f.veredicto === 'Omitida') this.consola.omitido();
        this.consola.total();
        return r;
    }

    /** Consola resumida (una línea de color por fila y el tiempo total); el paso a paso solo con SCTR_DETALLE=1. */
    private readonly consola = new ConsolaEjecucion('EMISIÓN');

    private log(fila: FilaGeneralEmision, mensaje: string) {
        this.consola.detalle(fila.nro, mensaje);
    }

    private async iniciarSesion(usuario: string, limiteLoginMs = environment.sctrTimeoutMs): Promise<Buffer> {
        const credenciales = credencialesDeUsuario(usuario);
        await this.loginPage.abrir();
        await this.loginPage.ingresarCredenciales(credenciales.usuario, credenciales.contrasena);
        if ((await this.loginPage.esperarResultado(limiteLoginMs)) !== 'ok') throw new Error(`credencial inválida. ${await this.loginPage.textoMensajeError()}`.trim());
        await this.menuPage.validarSesionIniciada();
        await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
        await this.page.locator('div.loadingScreen').first().waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
        return this.captura();
    }

    /**
     * Límite por fila (SCTR_EMISION_LIMITE_FILA_MS, 15 min por defecto): si la fila se cuelga se marca Fallo, se cierra la pestaña
     * (eso corta cualquier acción pendiente), se abre otra en el mismo contexto, se vuelve a iniciar sesión y se sigue con la siguiente.
     */
    private async procesarConLimite(fila: FilaGeneralEmision, ruta: string): Promise<ResultadoFilaEmision> {
        const limite = Number(process.env.SCTR_EMISION_LIMITE_FILA_MS) || 15 * 60_000;
        let reloj: NodeJS.Timeout | undefined;
        const vencido = new Promise<'vencido'>((ok) => { reloj = setTimeout(() => ok('vencido'), limite); });
        const trabajo = this.procesar(fila, ruta);
        const ganador = await Promise.race([trabajo, vencido]);
        clearTimeout(reloj);
        if (ganador !== 'vencido') return ganador;
        const captura = await this.captura();
        const url = this.page.url();
        this.log(fila, `superó ${limite / 60_000} min (pantalla ${url}); se reinicia la pestaña y se continúa`);
        await this.reiniciarPagina(fila.usuario);
        await Promise.race([trabajo.catch(() => undefined), new Promise((ok) => setTimeout(ok, 30_000))]);
        return {
            fila, veredicto: 'Fallo', escritoEnExcel: false, notas: [],
            detalle: `La fila superó el límite de ${limite / 60_000} min y se cortó (pantalla: ${url}); revisar la cotización ${fila.nroCotizacion} en Consulta de Cotización antes de reejecutar`,
            evidencias: [{ nombre: 'Pantalla al superar el límite de tiempo', imagen: captura }],
        };
    }

    private async reiniciarPagina(usuario: string) {
        const vieja = this.page;
        const nueva = await vieja.context().newPage();
        nueva.setDefaultTimeout(environment.sctrTimeoutMs);
        await this.instalarCierreAvisos(nueva);
        (this as unknown as { page: Page }).page = nueva;
        this.loginPage = new SctrLoginPage(nueva);
        this.menuPage = new SctrMenuPage(nueva);
        this.emision = new SctrEmisionPage(nueva);
        for (const p of vieja.context().pages()) if (p !== nueva) await p.close().catch(() => undefined);
        // La sesión puede seguir viva en el contexto: si el login no aplica, basta con que el menú esté disponible
        await this.iniciarSesion(usuario).catch(async () => { await this.menuPage.validarSesionIniciada(); });
    }

    /**
     * La plataforma a veces queda bloqueada con la pantalla de carga (todo oscurecido) y ningún clic responde. Antes de cada fila se
     * comprueba: si sigue cargando se actualiza la página (2 veces) y, si aun así no responde, se reinicia la pestaña con nuevo login.
     */
    private async asegurarPantallaUtil(fila: FilaGeneralEmision) {
        for (let intento = 1; intento <= 3; intento++) {
            await this.page.keyboard.press('Escape').catch(() => undefined);
            const libre = await this.page.locator('div.loadingScreen').first().waitFor({ state: 'hidden', timeout: 30_000 }).then(() => true, () => false);
            if (libre) return;
            this.log(fila, `la plataforma sigue bloqueada cargando (intento ${intento}); ${intento < 3 ? 'se actualiza la página' : 'se reinicia la pestaña'}`);
            if (intento < 3) {
                await this.page.reload().catch(() => undefined);
                await this.page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
            } else await this.reiniciarPagina(fila.usuario);
        }
    }

    private async procesar(fila: FilaGeneralEmision, ruta: string): Promise<ResultadoFilaEmision> {
        const res: ResultadoFilaEmision = { fila, veredicto: 'Éxito', escritoEnExcel: false, evidencias: [], notas: [] };
        const evidencia = async (nombre: string) => res.evidencias.push({ nombre, imagen: await this.captura() });
        let ultimoPaso = '(ninguno)';
        try {
            await this.asegurarPantallaUtil(fila);
            // Abrir Emisión: si el menú no responde se actualiza la página; si sigue sin responder se reinicia la pestaña (nuevo login)
            for (let intento = 1; ; intento++) {
                try {
                    await this.menuPage.irAEmitir();
                    await this.emision.esperarListo();
                    break;
                } catch (e) {
                    if (intento >= 3) throw e;
                    this.log(fila, `no se pudo abrir Emisión (intento ${intento}): ${(e as Error).message.split('\n')[0].slice(0, 120)}; ${intento === 1 ? 'se actualiza la página' : 'se reinicia la pestaña'}`);
                    if (intento === 1) { await this.page.reload().catch(() => undefined); await this.page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined); }
                    else await this.reiniciarPagina(fila.usuario);
                }
            }
            ultimoPaso = 'pantalla de emisión'; this.log(fila, `paso: ${ultimoPaso}`);

            if (!(await this.emision.buscarCotizacion(fila.nroCotizacion))) {
                const mensaje = await this.mensajeVentana(res);
                // Cash/Transferencia ya generados antes: la app avisa "Póliza en proceso de pago adelantado"; solo se verifica el estado
                // (Cash con Genera Emision = SI también: el pago ya se hizo y solo falta ver la póliza en Consulta)
                if ((!fila.generaEmision || MEDIOS_DE_PAGO[sinTildes(fila.formaPago)] === 'cash') && /proceso de pago/i.test(mensaje)) {
                    res.notas.push('La cotización ya estaba en proceso de pago (generada en una ejecución anterior); se verifica su estado');
                    await this.verificarResultado(fila, res, evidencia);
                    if (!fila.generaEmision) return res;
                    return this.anotarPolizas(fila, res, ruta);
                }
                // "Cotización ya emitida con la(s) siguiente(s) poliza(s): 4000005663 / 5000007845": la emitió esta misma fila en una
                // corrida anterior (cada cotización está asignada a una sola fila) pero la póliza no llegó al Excel: se recupera y se anota
                const yaEmitida = /ya emitida[^:]*:\s*([\d\s/,-]+)/i.exec(mensaje);
                if (yaEmitida && fila.generaEmision) {
                    const numeros = yaEmitida[1].match(/\d{6,}/g) ?? [];
                    res.notas.push(`La cotización ya estaba emitida (corrida anterior) con las pólizas ${numeros.join(' / ')}; se verifican en Consulta de Cotización y se anotan`);
                    // Los números del mensaje mandan (la grilla de Consulta solo muestra una columna "Póliza")
                    Object.assign(res, clasificarPolizas(numeros));
                    await this.verificarResultado(fila, res, evidencia);
                    if (res.veredicto === 'Éxito') res.veredicto = 'Éxito con observación';
                    res.detalle = `Emitida en una corrida anterior (pólizas ${numeros.join(' / ')}). ${res.detalle ?? ''}`.trim();
                    return this.anotarPolizas(fila, res, ruta);
                }
                await evidencia(`Cotización ${fila.nroCotizacion} no cargada`);
                // "Póliza en proceso de pago adelantado": la cotización ya se usó para una emisión y no se puede reutilizar
                if (/proceso de pago/i.test(mensaje)) throw new Error(`COTIZACION_YA_USADA: la cotización ${fila.nroCotizacion} ya se usó para una emisión (${mensaje}); la fila necesita otra cotización del mismo color`);
                throw new Error(`La aplicación no cargó la cotización ${fila.nroCotizacion}${mensaje ? `: ${mensaje}` : ''}`);
            }
            await this.cerrarAvisos(res);
            await evidencia(`Cotización ${fila.nroCotizacion} cargada`);
            ultimoPaso = 'búsqueda de la cotización'; this.log(fila, `paso: ${ultimoPaso}`);

            // 1) Tipo de renovación y trama, 2) modalidad de facturación. Angular puede re-renderizar el formulario y borrar lo ingresado:
            // antes de PROCESAR se verifica que todo siga en pantalla y, si se perdió algo, se vuelve a ingresar todo (máx. 3 veces).
            const casillas = this.casillasEsperadas(fila);
            for (let intento = 1; ; intento++) {
                if (intento > 1) {
                    await this.cerrarAvisos(res).catch(() => undefined);
                    await this.page.reload();
                    await this.emision.esperarListo();
                    if (!(await this.emision.buscarCotizacion(fila.nroCotizacion))) throw new Error(`La aplicación no recargó la cotización ${fila.nroCotizacion} tras el re-render del formulario`);
                    await this.cerrarAvisos(res);
                }
                await this.cargarTrama(fila, res, evidencia);
                ultimoPaso = 'carga de la trama'; this.log(fila, `paso: ${ultimoPaso}`);
                await this.marcarFacturacion(fila, res);
                if (casillas.length) await evidencia(intento === 1 ? 'Modalidad de facturación seleccionada' : `Modalidad de facturación seleccionada (intento ${intento})`);
                ultimoPaso = 'modalidad de facturación'; this.log(fila, `paso: ${ultimoPaso}`);
                // Tras validar la trama y que cargue se presiona PROCESAR de inmediato (sin margen de espera); solo se cierran avisos abiertos
                await this.cerrarAvisos(res);
                // Al marcar REGULA MES VENCIDO la app puede cambiar sola la renovación (p. ej. a Mensual): se vuelve a elegir la del Excel;
                // si la app la vuelve a cambiar es una regla del negocio (combinación no permitida), no un re-render: se informa y se termina
                // Procedimiento normal: al marcar REGULA MES VENCIDO + acumulada/mixta la app cambia el tipo de renovación; se respeta lo que deja la app
                const rmv = fila.facturacionAcumulada || fila.facturacionMixta;
                let renovEsperada = fila.tipoRenovacion;
                if (rmv) {
                    const actual = await this.emision.renovacionActual();
                    if (actual && actual.toLowerCase() !== fila.tipoRenovacion.trim().toLowerCase()) {
                        renovEsperada = actual;
                        this.log(fila, `con REGULA MES VENCIDO la app dejó la renovación en ${actual} (Excel: ${fila.tipoRenovacion}); se continúa con la de la app`);
                        res.notas.push(`Con REGULA MES VENCIDO la aplicación cambia la renovación de ${fila.tipoRenovacion} a ${actual} (procedimiento normal)`);
                    }
                }
                if (casillas.length && !rmv) {
                    const antes = await this.emision.datosPerdidos({ tipoRenovacion: fila.tipoRenovacion, casillas: [] });
                    const renov = antes.find((d) => d.startsWith('tipo de renovación'));
                    if (renov) {
                        this.log(fila, `tras marcar la facturación la app cambió la renovación (${renov}); se vuelve a elegir ${fila.tipoRenovacion}`);
                        await this.emision.seleccionarRenovacion(fila.tipoRenovacion).catch(() => undefined);
                        await this.page.waitForTimeout(1_500);
                        const despues = await this.emision.datosPerdidos({ tipoRenovacion: fila.tipoRenovacion, casillas: [] });
                        const sigue = despues.find((d) => d.startsWith('tipo de renovación'));
                        if (sigue) {
                            await evidencia('La aplicación fuerza otro tipo de renovación con la facturación elegida');
                            throw new Error(`La aplicación no permite renovación ${fila.tipoRenovacion} con ${casillas.map((c) => c.nombre).join(' + ')}: la cambia sola (${sigue}). Revisar el dato del caso o la regla de negocio`);
                        }
                    }
                }
                const perdidos = await this.emision.datosPerdidos({ tipoRenovacion: renovEsperada, casillas });
                if (!(await this.emision.procesarDisponible())) perdidos.push('botón PROCESAR disponible');
                if (!perdidos.length) break;
                await evidencia(`Formulario re-renderizado: se perdió ${perdidos.join(', ')}`);
                this.log(fila, `formulario re-renderizado (intento ${intento}): se perdió ${perdidos.join(', ')}`);
                if (intento >= 3) throw new Error(`El formulario de emisión se re-renderizó y perdió los datos ingresados en 3 intentos (${perdidos.join(', ')})`);
                res.notas.push(`Re-render del formulario (intento ${intento}): se perdió ${perdidos.join(', ')}; se recarga la cotización y se ingresa todo de nuevo`);
            }

            // 4) Procesar y forma de pago
            await this.emision.procesar();
            await this.esperarYManejarVentanas(fila, res, evidencia);
            ultimoPaso = 'procesar y forma de pago'; this.log(fila, `paso: ${ultimoPaso}`);

            // 5) Resultado: estado de la cotización y pólizas en Consulta de Cotización
            await this.verificarResultado(fila, res, evidencia);
            // Cash: la grilla de Consulta muestra una sola columna "Póliza"; para tener Salud y Pensión se busca la cotización en Emitir:
            // la app responde "Cotización ya emitida con la(s) siguiente(s) póliza(s): X / Y"
            if (MEDIOS_DE_PAGO[sinTildes(fila.formaPago)] === 'cash' && fila.generaEmision && res.veredicto !== 'Fallo') await this.completarPolizasDesdeEmitir(fila, res);
        } catch (e) {
            // La app ya entregó los números de póliza (mensaje final de la emisión): un error al verificar en Consulta no debe perderlos
            if (fila.generaEmision && (res.polizaSalud || res.polizaPension)) {
                res.veredicto = 'Éxito con observación';
                res.detalle = `Póliza emitida (según el mensaje de la aplicación), pero falló la verificación posterior: ${(e as Error).message.split('\n')[0]} · Último paso completado: ${ultimoPaso}`;
                await evidencia('Captura del punto de fallo (verificación)').catch(() => undefined);
                if (await this.emision.hayVentana()) await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO).catch(() => undefined);
                return this.anotarPolizas(fila, res, ruta);
            }
            res.veredicto = 'Fallo';
            res.detalle = `${(e as Error).message.split('\n')[0]} · Último paso completado: ${ultimoPaso}`;
            await evidencia('Captura del punto de fallo').catch(() => undefined);
            // Una ventana abierta bloquearía la fila siguiente
            if (await this.emision.hayVentana()) await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO).catch(() => undefined);
            return res;
        }
        return this.anotarPolizas(fila, res, ruta);
    }

    private async completarPolizasDesdeEmitir(fila: FilaGeneralEmision, res: ResultadoFilaEmision) {
        try {
            await this.cerrarAvisos(res);
            await this.menuPage.irAEmitir();
            await this.emision.esperarListo();
            if (await this.emision.buscarCotizacion(fila.nroCotizacion)) return; // cargó como pendiente: no hay mensaje de emitida
            const mensaje = await this.mensajeVentana(res);
            const numeros = /ya emitida[^:]*:\s*([\d\s/,-]+)/i.exec(mensaje)?.[1].match(/\d{6,}/g) ?? [];
            if (!numeros.length) return;
            const c = clasificarPolizas(numeros);
            res.polizaSalud = c.polizaSalud ?? res.polizaSalud;
            res.polizaPension = c.polizaPension ?? res.polizaPension;
            res.notas.push(`Pólizas completadas desde Emitir ("ya emitida"): ${numeros.join(' / ')}`);
        } catch (e) {
            res.notas.push(`No se pudieron completar las pólizas desde Emitir: ${(e as Error).message.split('\n')[0]}`);
        }
    }

    /** Escribe en el Excel las pólizas obtenidas (solo filas con Genera Emision = SI). */
    private anotarPolizas(fila: FilaGeneralEmision, res: ResultadoFilaEmision, ruta: string): ResultadoFilaEmision {
        if (fila.generaEmision && (res.polizaSalud || res.polizaPension)) {
            try {
                escribirPolizas(fila.filaExcel, { salud: res.polizaSalud, pension: res.polizaPension }, ruta);
                res.escritoEnExcel = true;
            } catch (e) {
                res.detalle = `${res.detalle ? res.detalle + ' · ' : ''}No se pudo escribir la póliza en el Excel (¿está abierto?): ${(e as Error).message}`;
            }
        }
        return res;
    }

    /** Casillas de facturación que la fila debe dejar marcadas (las mismas que marca marcarFacturacion). */
    private casillasEsperadas(fila: FilaGeneralEmision) {
        const c: Array<{ etiqueta: RegExp; nombreCampo?: string; nombre: string }> = [];
        if (fila.facturacionAnticipada) c.push({ etiqueta: /facturaci[oó]n anticipada/i, nombreCampo: 'FAC_ANTICIPADA', nombre: 'facturación anticipada' });
        if (fila.facturacionAcumulada || fila.facturacionMixta) c.push({ etiqueta: /regula\s+mes\s+vencido/i, nombre: 'REGULA MES VENCIDO' });
        if (fila.facturacionAcumulada) c.push({ etiqueta: /facturaci[oó]n acumulada/i, nombre: 'facturación acumulada' });
        if (fila.facturacionMixta) c.push({ etiqueta: /facturaci[oó]n mixta/i, nombre: 'facturación mixta' });
        return c;
    }

    private async marcarFacturacion(fila: FilaGeneralEmision, res: ResultadoFilaEmision) {
        if (fila.facturacionAnticipada) { await this.emision.facturacionAnticipada(); res.notas.push('Facturación anticipada marcada'); }
        if (fila.facturacionAcumulada || fila.facturacionMixta) {
            const tipo = fila.facturacionAcumulada ? 'acumulada' : 'mixta';
            // Procedimiento: marcar REGULA MES VENCIDO → de inmediato acumulada o mixta → OK a cualquier aviso → VALIDAR la trama enseguida.
            // (los avisos con solo OK los cierra al instante el manejador de avisos; aquí no se espera por ellos)
            await this.cerrarAvisos(res);
            await this.emision.regulaMesVencido();
            await this.emision.marcarModalidadRapido(tipo);
            await this.cerrarAvisos(res);
            for (let v = 1; v <= 3; v++) {
                await this.emision.validarTrama();
                const marca = this.avisosCerrados.length;
                let msg = await this.mensajeVentana(res, 20_000);
                if (!msg) msg = this.avisosCerrados.slice(marca).join(' | ');
                this.log(fila, `validación ${v} de la trama tras REGULA MES VENCIDO + ${tipo}: ${(msg || '(sin mensaje)').slice(0, 200)}`);
                res.notas.push(`REGULA MES VENCIDO + facturación ${tipo}; trama validada${msg ? ` (${msg})` : ''}`);
                if (!/debe seleccionar una modalidad/i.test(msg)) break;
                // La app no registró la modalidad: se vuelve a marcar y se valida al instante
                await this.emision.marcarModalidadRapido(tipo);
                await this.cerrarAvisos(res);
            }
        }
    }

    private async cargarTrama(fila: FilaGeneralEmision, res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        if (!fila.tipoRenovacion) throw new Error('La fila no trae Tipo Renovacion');
        // Ante "error interno" al validar (la app deja el formulario sin renovación) se actualiza la página y se ingresa la data de nuevo (máx. 3 intentos)
        for (let intento = 1; intento <= MAX_INTENTOS_TRAMA; intento++) {
            if (intento > 1) {
                try {
                    await this.page.reload();
                    await this.emision.esperarListo();
                    if (!(await this.emision.buscarCotizacion(fila.nroCotizacion))) throw new Error(`no recargó la cotización ${fila.nroCotizacion}`);
                    await this.cerrarAvisos(res);
                } catch (e) {
                    // Plataforma lenta o colgada al recargar: cuenta como intento fallido y se prueba de nuevo
                    res.notas.push(`Recarga para el intento ${intento} falló: ${(e as Error).message.split('\n')[0]}`);
                    this.log(fila, `recarga para el intento ${intento} de la trama falló: ${(e as Error).message.split('\n')[0].slice(0, 200)}`);
                    if (intento >= MAX_INTENTOS_TRAMA) throw new Error(`La aplicación no recargó la cotización ${fila.nroCotizacion} tras ${MAX_INTENTOS_TRAMA} intentos (plataforma lenta)`);
                    continue;
                }
            }
            // Primero la trama (la app avisa que falta la renovación y limpia el formulario), luego renovación y VALIDAR
            let mensaje = '';
            const marcaAvisos = this.avisosCerrados.length;
            try {
                await this.emision.subirTrama(TRAMA);
                // Sale el aviso "Debe ingresar un tipo de renovación": se cierra con OK y se elige la renovación de inmediato
                // (si el manejador automático ya lo cerró, se usa su texto y no se espera)
                const yaCerrado = this.avisosCerrados.slice(marcaAvisos).join(' | ');
                const trasSubir = yaCerrado || await this.mensajeVentana(res);
                // "Existen errores en la subida de la trama": no se descarga el archivo de errores; se actualiza la página y se ingresa todo de nuevo
                if (/existen errores|errores en la (subida|carga)|error.*trama/i.test(trasSubir)) throw new Error(`errores en la subida de la trama: ${trasSubir}`);
                await this.emision.seleccionarRenovacion(fila.tipoRenovacion);
                await this.emision.validarTrama();
                // La validación puede tardar con la plataforma lenta: se espera su mensaje hasta 20 s
                mensaje = await this.mensajeVentana(res, 20_000);
            } catch (e) {
                mensaje = `fallo del paso: ${(e as Error).message.split('\n')[0]}`;
                await this.cerrarAvisos(res).catch(() => undefined);
            }
            await evidencia(intento === 1 ? 'Trama subida, tipo de renovación y validación' : `Trama subida, tipo de renovación y validación (intento ${intento})`);
            // El aviso de validación pudo cerrarse automáticamente (manejador de avisos): se usa su texto
            if (!/valid[oó] correctamente/i.test(mensaje)) mensaje = this.avisosCerrados.slice(marcaAvisos).find((t) => /valid[oó] correctamente/i.test(t)) ?? mensaje;
            if (/valid[oó] correctamente/i.test(mensaje)) { res.notas.push(`Trama ${path.basename(TRAMA)} subida; renovación ${fila.tipoRenovacion}; validada correctamente${intento > 1 ? ` (intento ${intento})` : ''}`); return; }
            res.notas.push(`Validación de la trama (intento ${intento}): ${mensaje || '(sin mensaje)'}; se actualiza la página y se ingresa la data de nuevo`);
            this.log(fila, `trama intento ${intento} sin éxito: ${(mensaje || '(sin mensaje)').slice(0, 200)}`);
        }
        throw new Error(`La aplicación respondió con error al validar la trama en ${MAX_INTENTOS_TRAMA} intentos`);
    }

    /** Espera las ventanas posteriores a PROCESAR (confirmación, medio de pago, resultado) y las atiende según la forma de pago. */
    private async esperarYManejarVentanas(fila: FilaGeneralEmision, res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        const medio = MEDIOS_DE_PAGO[sinTildes(fila.formaPago)];
        if (fila.formaPago && !medio) throw new Error(`Forma de Pago "${fila.formaPago}" no reconocida (Credito/Directo, Cash, Transferencia o vacío)`);
        let pagoElegido = false;
        const marcaAvisos = this.avisosCerrados.length;
        for (let vuelta = 1; vuelta <= 8; vuelta++) {
            // Si aún falta elegir el medio de pago, "Información del pago" puede tardar con la plataforma lenta: se espera más
            // Tras "Continuar", el mensaje "Se ha generado correctamente la póliza…" puede tardar con la plataforma lenta
            const sinPoliza = !res.polizaSalud && !res.polizaPension;
            const espera = vuelta === 1 ? 25_000 : medio && !pagoElegido ? 45_000 : sinPoliza ? 60_000 : 10_000;
            if (!(await this.emision.esperarVentana(espera))) break;
            const texto = await this.emision.textoVentana();
            await evidencia(`Mensaje de la aplicación (${vuelta}): ${texto.slice(0, 60)}`);
            res.notas.push(`Mensaje ${vuelta}: ${texto}`);
            this.log(fila, `mensaje ${vuelta} tras PROCESAR: ${texto.slice(0, 250)}`);
            // (los errores del servidor se lanzan para que la fila se reintente)
        // Mensajes de negocio que bloquean la emisión: se informan tal cual (no es un error del script ni de la plataforma)
            if (/hubo un error con el servidor|error interno/i.test(texto) && !res.polizaSalud && !res.polizaPension) {
                await this.emision.pulsarEnVentana(BOTON_CERRAR_AVISO).catch(() => undefined);
                throw new Error(`La plataforma respondió "Hubo un error con el servidor" tras PROCESAR`);
            }
            if (/no cuenta con tarifas|no est[aá] permitid|no se puede emitir|no es posible emitir/i.test(texto)) {
                await this.emision.pulsarEnVentana(BOTON_CERRAR_AVISO).catch(() => undefined);
                throw new Error(`La aplicación bloquea la emisión: "${texto.replace(/\s*OK\s*$/i, '').trim()}" (revisar configuración/regla de negocio)`);
            }
            // "Se ha generado correctamente la póliza de Pensión N° 4000005654 y la póliza de Salud N° 5000007835 con Constancia…"
            res.polizaPension = /p[oó]liza de Pensi[oó]n\s*N[°º]?\s*(\d+)/i.exec(texto)?.[1] ?? res.polizaPension;
            res.polizaSalud = /p[oó]liza de Salud\s*N[°º]?\s*(\d+)/i.exec(texto)?.[1] ?? res.polizaSalud;
            if (medio && !pagoElegido && /informaci[oó]n del pago|siguientes formas/i.test(texto) && (await this.emision.elegirMedioDePago(medio))) {
                pagoElegido = true;
                res.notas.push(`Forma de pago elegida: ${fila.formaPago}`);
                await evidencia(`Forma de pago ${fila.formaPago} elegida`);
                // Cash/Transferencia llevan a otra pantalla: se continúa/acepta o se actualiza la página
                if (medio !== 'credito') {
                    // Igual que con Crédito: tras elegir el medio hay que pulsar "Generar" para que la app envíe a la página externa de pago
                    await this.page.waitForTimeout(1_500);
                    const generar = await this.emision.pulsarEnVentana(/^\s*(generar|confirmar)\s*$/i);
                    res.notas.push(`Botón pulsado: ${generar ?? '(Generar no disponible)'}`);
                    if (!generar) throw new Error(`Tras elegir ${fila.formaPago} no apareció el botón Generar`);
                    if (medio === 'transferencia') await this.cerrarAvisoTransferencia(res, evidencia);
                    else await this.continuarPagoExterno(res, evidencia);
                    return; }
            }
            // Avanza con el botón afirmativo; los de cancelar/cerrar se dejan para el final
            const pulsado = await this.emision.pulsarEnVentana(/^\s*(s[ií]|aceptar|continuar|confirmar|emitir|procesar|pagar|ok)\s*$/i)
                ?? await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO);
            res.notas.push(`Botón pulsado: ${pulsado ?? '(ninguno)'}`);
            await this.page.waitForTimeout(1_500);
            if (/p[oó]liza.*(generad|emitid)|se emiti[oó]|emisi[oó]n.*(correcta|exitosa)/i.test(texto) && !/error/i.test(texto)) break;
        }
        // El mensaje con la póliza pudo cerrarse automáticamente (manejador de avisos): se toman sus números
        for (const t of this.avisosCerrados.slice(marcaAvisos)) {
            res.polizaPension = res.polizaPension ?? /p[oó]liza de Pensi[oó]n\s*N[°º]?\s*(\d+)/i.exec(t)?.[1];
            res.polizaSalud = res.polizaSalud ?? /p[oó]liza de Salud\s*N[°º]?\s*(\d+)/i.exec(t)?.[1];
        }
        // Si la app emitió directo (ya dio el número de póliza) no hace falta la pantalla de pago
        if (medio && !pagoElegido && !res.polizaSalud && !res.polizaPension) {
            throw new Error(`No apareció la pantalla "Información del pago" para elegir ${fila.formaPago}`);
        }
        await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
    }

    /** Transferencia: tras cerrar el mensaje la app envía a Consulta de Cotización; verificarResultado comprueba el rojo (sin póliza). */
    private cerrarAvisoTransferencia(res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        return this.cerrarMensajePago('Transferencia', 90_000, res, evidencia);
    }

    /** Cash: tras cerrar el mensaje, verificarResultado espera 1 min y busca la cotización (verde y con número de póliza). */
    private continuarPagoExterno(res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        return this.cerrarMensajePago('Cash', 120_000, res, evidencia);
    }

    /**
     * Cash/Transferencia: la app envía a otra página (o pestaña) que carga y muestra un mensaje emergente. Se revisan todas las
     * pestañas cada ~1 s (la más nueva primero) y se pulsa "Cerrar" (o la ×) en cuanto es visible; "Aceptar"/"Continuar" solo si
     * no hay Cerrar. Los diálogos nativos del navegador se aceptan. Si el mensaje no aparece no se recarga la página de pago
     * (podría repetir la operación): se registra y se sigue a la consulta.
     */
    private async cerrarMensajePago(medio: 'Cash' | 'Transferencia', limiteMs: number, res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        const contexto = this.page.context();
        const original = this.page;
        const aceptarNativo = (d: import('@playwright/test').Dialog) => { res.notas.push(`${medio}: diálogo del navegador aceptado: ${d.message()}`); d.accept().catch(() => undefined); };
        const conDialogo = new Set<Page>();
        const cerrarDe = (p: Page) => p.getByRole('button', { name: /^\s*cerrar\s*$/i })
            .or(p.locator('[role="dialog"] button, .modal.show button, .swal2-popup button').filter({ hasText: /^\s*cerrar\s*$/i }))
            .or(p.locator('.swal2-close, .modal.show button.close, [role="dialog"] button[aria-label="Close"], [role="dialog"] button[aria-label="Cerrar"]'))
            .filter({ visible: true }).first();
        const aceptarDe = (p: Page) => p.getByRole('button', { name: /^\s*(aceptar|continuar)\s*$/i })
            .or(p.locator('.swal2-confirm, [role="dialog"] button, .modal.show button').filter({ hasText: /^\s*(aceptar|continuar)\s*$/i }))
            .filter({ visible: true }).first();
        const inicio = Date.now();
        let destino: Page = original;
        let pulsado: string | undefined;
        while (!pulsado && Date.now() - inicio < limiteMs) {
            const abiertas = [...contexto.pages()].reverse();
            for (const p of abiertas) if (!conDialogo.has(p)) { p.on('dialog', aceptarNativo); conDialogo.add(p); }
            // Primero "Cerrar" en cualquier pestaña; "Aceptar/Continuar" solo pasados 10 s sin ver un Cerrar
            const candidatos = Date.now() - inicio > 10_000 ? [cerrarDe, aceptarDe] : [cerrarDe];
            buscar: for (const de of candidatos) for (const p of abiertas) {
                const boton = de(p);
                if (!(await boton.isVisible().catch(() => false))) continue;
                destino = p;
                pulsado = ((await boton.innerText().catch(() => '')) || 'Cerrar (×)').trim();
                res.evidencias.push({ nombre: `${medio}: mensaje emergente${p !== original ? ' (página de pago)' : ''}`, imagen: await p.screenshot({ timeout: 5_000 }).catch(() => Buffer.alloc(0)) });
                await boton.click({ timeout: 5_000 }).catch(() => boton.click({ force: true, timeout: 5_000 }).catch(() => undefined));
                break buscar;
            }
            if (!pulsado) await original.waitForTimeout(1_000);
        }
        if (pulsado) {
            res.notas.push(`${medio}: se pulsó "${pulsado}" en el mensaje emergente a los ${Math.round((Date.now() - inicio) / 1000)} s (${destino.url().slice(0, 80)})`);
            await destino.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
        } else {
            res.notas.push(`${medio}: no apareció el mensaje emergente en ${limiteMs / 1000} s; se continúa a Consulta de Cotización`);
            res.evidencias.push({ nombre: `${medio}: página de pago sin mensaje`, imagen: await destino.screenshot({ fullPage: true }).catch(() => Buffer.alloc(0)) });
        }
        for (const p of conDialogo) p.off('dialog', aceptarNativo);
        for (const p of contexto.pages()) if (p !== original) await p.close().catch(() => undefined);
        await original.bringToFront().catch(() => undefined);
        await evidencia(`${medio}: tras cerrar el mensaje`);
    }

    /** Valida el desenlace en Consulta de Cotización según "Genera Emision" y el resultado esperado. */
    private async verificarResultado(fila: FilaGeneralEmision, res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        await this.cerrarAvisos(res);
        // Si la plataforma sigue procesando (pantalla de carga encima) ningún clic responde: se espera a que termine
        await this.page.locator('div.loadingScreen').first().waitFor({ state: 'hidden', timeout: 120_000 }).catch(() => undefined);
        this.log(fila, `paso: Consulta de Cotización${MEDIOS_DE_PAGO[sinTildes(fila.formaPago)] === 'cash' ? ' (Cash: espera 1 min y reconsulta hasta 5 min por la póliza)' : ''}`);
        // Cash: la póliza tarda en reflejarse; se espera 1 min antes de ir a Consulta y luego se reconsulta hasta ver el número (máx. 2 min más).
        // Transferencia no genera póliza: se consulta directo (queda pendiente de pago en rojo).
        const esCash = MEDIOS_DE_PAGO[sinTildes(fila.formaPago)] === 'cash';
        if (esCash) { res.notas.push('Pago Cash: se esperó 1 minuto antes de ir a Consulta de Cotización'); await this.page.waitForTimeout(60_000); }
        await this.menuPage.irAConsultaCotizacion();
        let estado = await this.emision.consultarCotizacion(fila.nroCotizacion);
        // Cash: la cotización debe quedar en verde y con número de póliza; se reconsulta cada 20 s (máx. 4 min más, ~5 min en total con la espera inicial) hasta ver ambos
        const conPoliza = () => !!(estado && (estado.polizaSalud || estado.polizaPension || estado.poliza));
        // Cada 3er intento se actualiza la página (F5) por si la grilla quedó con datos viejos
        for (let i = 0; i < 12 && esCash && (!estado || estado.sombreado !== 'verde' || (fila.generaEmision && !conPoliza())); i++) {
            await this.page.waitForTimeout(20_000);
            if (i % 3 === 2) {
                await this.page.reload().catch(() => undefined);
                await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
                if (!/\/sctr\/consulta-cotizacion/.test(this.page.url())) await this.menuPage.irAConsultaCotizacion();
            }
            estado = await this.emision.consultarCotizacion(fila.nroCotizacion);
        }
        if (esCash) res.notas.push(`Pago Cash: Consulta de Cotización → ${estado ? `fila ${estado.sombreado}, póliza ${conPoliza() ? 'presente' : 'ausente'}` : 'cotización no encontrada'}`);
        // "Queda sombreado en verde pero tarda 1 min en actualizarse": se reconsulta hasta ver el verde (máx. ~90 s)
        const esperaVerde = esCash || /verde/i.test(fila.resultadoEsperado);
        for (let i = 0; i < 6 && !esCash && esperaVerde && estado && estado.sombreado !== 'verde'; i++) {
            await this.page.waitForTimeout(15_000);
            estado = await this.emision.consultarCotizacion(fila.nroCotizacion);
        }
        await evidencia(`Consulta de Cotización ${fila.nroCotizacion}`);
        if (!estado) throw new Error(`La cotización ${fila.nroCotizacion} no aparece en Consulta de Cotización`);
        res.estadoCotizacion = estado;
        // Los números salen del mensaje final de la emisión; la grilla solo se usa si el mensaje no los trajo
        if (!res.polizaSalud && !res.polizaPension) {
            const deGrilla = clasificarPolizas([estado.polizaSalud, estado.polizaPension, estado.poliza].filter(Boolean) as string[]);
            res.polizaSalud = estado.polizaSalud || deGrilla.polizaSalud; res.polizaPension = estado.polizaPension || deGrilla.polizaPension;
        }
        else if ((estado.polizaSalud && estado.polizaSalud !== res.polizaSalud) || (estado.polizaPension && estado.polizaPension !== res.polizaPension))
            res.notas.push(`La grilla de Consulta de Cotización muestra Salud ${estado.polizaSalud || '-'} / Pensión ${estado.polizaPension || '-'}`);
        const polizas = [res.polizaSalud && `Salud ${res.polizaSalud}`, res.polizaPension && `Pensión ${res.polizaPension}`].filter(Boolean).join(' / ');
        const resumen = `Estado ${estado.estado || '(vacío)'}, fila ${estado.sombreado}${estado.colorCss ? ` [${estado.colorCss}]` : ""}${polizas ? `, pólizas ${polizas}` : ', sin póliza'}`;

        if (fila.generaEmision) {
            if (polizas && esCash && estado.sombreado !== 'verde') { res.veredicto = 'Éxito con observación'; res.detalle = `Póliza generada, pero la cotización no quedó sombreada en verde. ${resumen}`; }
            else if (polizas) res.detalle = resumen;
            else {
                res.veredicto = 'Fallo';
                res.detalle = `Se esperaba generar la póliza y no hay número de póliza. ${resumen}`;
            }
            return;
        }
        // No debe emitir: no hay póliza y el sombreado coincide con lo esperado (rojo = pendiente de pago, verde = pagado pendiente de actualizar)
        const esperaRojo = /rojo|pendiente de pago/i.test(fila.resultadoEsperado);
        if (polizas) { res.veredicto = 'Fallo'; res.detalle = `No debía generar póliza pero se generó. ${resumen}`; return; }
        if (esperaRojo && estado.sombreado !== 'rojo') { res.veredicto = 'Éxito con observación'; res.detalle = `Sin póliza (correcto), pero no se detectó el sombreado rojo de pendiente de pago en la fila. ${resumen}`; return; }
        if (esperaVerde && estado.sombreado !== 'verde') { res.veredicto = 'Éxito con observación'; res.detalle = `Sin póliza (correcto), pero no se detectó el sombreado verde en la fila. ${resumen}`; return; }
        res.detalle = resumen;
    }

    /** Si la aplicación muestra un aviso (error de búsqueda, etc.) lo registra, lo cierra y devuelve su texto. */
    private async mensajeVentana(res: ResultadoFilaEmision, esperaMs = 4_000): Promise<string> {
        if (!(await this.emision.esperarVentana(esperaMs))) return '';
        const texto = await this.emision.textoVentana();
        res.notas.push(`Mensaje de la aplicación: ${texto}`);
        this.log(res.fila, `mensaje de la app: ${texto.slice(0, 250)}`);
        await this.cerrarVentanaSinDescargar();
        return texto;
    }
    private async cerrarAvisos(res: ResultadoFilaEmision) {
        // Máx. 5 vueltas: una ventana que no se cierra no debe colgar la fila
        for (let vuelta = 0; vuelta < 5 && (await this.emision.hayVentana()); vuelta++) {
            res.notas.push(`Aviso al cargar la cotización: ${await this.emision.textoVentana()}`);
            if (!(await this.cerrarVentanaSinDescargar())) break;
        }
    }

    /** Cierra el aviso abierto con Aceptar/OK/Cerrar; si solo ofrece botones de descarga no los pulsa y cierra con Escape. */
    private async cerrarVentanaSinDescargar(): Promise<boolean> {
        const pulsado = await this.emision.pulsarEnVentana(BOTON_CERRAR_AVISO).catch(() => undefined)
            ?? await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO).catch(() => undefined);
        if (!pulsado) await this.page.keyboard.press('Escape').catch(() => undefined);
        await this.page.waitForTimeout(500);
        return !!pulsado || !(await this.emision.hayVentana());
    }

    private async cerrarSesion() {
        const boton = this.page.getByRole('button', { name: 'Cerrar sesión' });
        if (await boton.isVisible().catch(() => false)) {
            await boton.click().catch(() => undefined);
            await this.page.waitForURL(/\/login\/?$/, { timeout: 15_000 }).catch(() => undefined);
        }
        if (!/\/login\/?$/.test(this.page.url())) {
            await this.page.context().clearCookies();
            await this.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }).catch(() => undefined);
        }
    }

    private async captura(): Promise<Buffer> {
        return this.page.screenshot({ fullPage: true, timeout: 15_000 }).catch(() => this.page.screenshot({ timeout: 15_000 }).catch(() => Buffer.alloc(0)));
    }
}
