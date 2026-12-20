import { Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { BaseFlow } from './base.flow';
import { SctrLoginPage } from '../pages/sctr-login.page';
import { SctrMenuPage } from '../pages/sctr-menu.page';
import { SctrEmisionPage, EstadoCotizacion } from '../pages/sctr-emision.page';
import { environment } from '../support/environment';
import { claveUsuario, credencialesDeUsuario } from '../support/sctr-general/usuarios';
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
const CUALQUIER_BOTON_AFIRMATIVO = /^(?!\s*(cancelar|no)\s*$).+/i;
const sinTildes = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/**
 * Flujo SCTR General - Emisión: lee la hoja "Emisión" de SCTR-General.xlsx y, por cada fila con Nro Cotizacion:
 *   buscar cotización → Tipo Renovación → subir TRAMA 1 y VALIDAR → modalidad de facturación (anticipada | RMV + acumulada/mixta)
 *   → PROCESAR → forma de pago (Crédito/Directo | Cash | Transferencia | ninguna).
 * Resultado: si emite, se leen y escriben los Nro Poliza Salud/Pension en el Excel; si no emite (cash/transferencia) se
 * verifica en Consulta de Cotización el estado y el sombreado esperado. Una sesión por usuario (el de la cotización de origen).
 * Filtros por entorno: SCTR_GENERAL_NROS ("CP-050,CP-053"), SCTR_GENERAL_USUARIO, SCTR_EMISION_REEJECUTAR=1, SCTR_EMISION_TRAMA.
 */
export class SctrEmisionFlow extends BaseFlow {
    private readonly loginPage: SctrLoginPage;
    private readonly menuPage: SctrMenuPage;
    private readonly emision: SctrEmisionPage;
    resultado?: ResultadoEjecucionEmision;

    constructor(page: Page) {
        super(page);
        this.loginPage = new SctrLoginPage(page);
        this.menuPage = new SctrMenuPage(page);
        this.emision = new SctrEmisionPage(page);
    }

    async ejecutar(ruta = RUTA_SCTR_GENERAL): Promise<ResultadoEjecucionEmision> {
        const r: ResultadoEjecucionEmision = { fechaHora: new Date().toISOString(), ruta, filas: [], erroresDeSesion: [], evidencias: [] };
        this.resultado = r;
        this.page.setDefaultTimeout(environment.sctrTimeoutMs);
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
                const credenciales = credencialesDeUsuario(filas[0].usuario);
                await this.loginPage.abrir();
                await this.loginPage.ingresarCredenciales(credenciales.usuario, credenciales.contrasena);
                if ((await this.loginPage.esperarResultado(environment.sctrTimeoutMs)) !== 'ok') throw new Error(`credencial inválida. ${await this.loginPage.textoMensajeError()}`.trim());
                await this.menuPage.validarSesionIniciada();
                sesionAbierta = true;
                await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
                await this.page.locator('div.loadingScreen').first().waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
                ingreso = await this.captura();
            } catch (e) {
                const causa = `Error de autenticación del usuario "${nombre}" (${clave || 'SCTR_USER'}): ${(e as Error).message.split('\n')[0]}`;
                const captura = await this.captura();
                r.erroresDeSesion.push({ usuario: nombre, causa, captura });
                for (const f of filas) r.filas.push({ fila: f, veredicto: 'Fallo', detalle: causa, escritoEnExcel: false, evidencias: [{ nombre: `Ingreso al sistema (usuario ${nombre}) - fallo de autenticación`, imagen: captura }], notas: [] });
                continue;
            }
            for (const f of filas) {
                const res = await this.procesar(f, ruta);
                if (ingreso) res.evidencias.unshift({ nombre: `Ingreso al sistema (usuario ${nombre})`, imagen: ingreso });
                r.filas.push(res);
            }
        }
        r.filas.sort((a, b) => a.fila.filaExcel - b.fila.filaExcel);
        return r;
    }

    private async procesar(fila: FilaGeneralEmision, ruta: string): Promise<ResultadoFilaEmision> {
        const res: ResultadoFilaEmision = { fila, veredicto: 'Éxito', escritoEnExcel: false, evidencias: [], notas: [] };
        const evidencia = async (nombre: string) => res.evidencias.push({ nombre, imagen: await this.captura() });
        let ultimoPaso = '(ninguno)';
        try {
            await this.menuPage.irAEmitir();
            await this.emision.esperarListo();
            ultimoPaso = 'pantalla de emisión';

            if (!(await this.emision.buscarCotizacion(fila.nroCotizacion))) {
                const mensaje = await this.mensajeVentana(res);
                // Cash/Transferencia ya generados antes: la app avisa "Póliza en proceso de pago adelantado"; solo se verifica el estado
                if (!fila.generaEmision && /proceso de pago/i.test(mensaje)) {
                    res.notas.push('La cotización ya estaba en proceso de pago (generada en una ejecución anterior); se verifica su estado');
                    await this.verificarResultado(fila, res, evidencia);
                    return res;
                }
                await evidencia(`Cotización ${fila.nroCotizacion} no cargada`);
                throw new Error(`La aplicación no cargó la cotización ${fila.nroCotizacion}${mensaje ? `: ${mensaje}` : ''}`);
            }
            await this.cerrarAvisos(res);
            await evidencia(`Cotización ${fila.nroCotizacion} cargada`);
            ultimoPaso = 'búsqueda de la cotización';

            // 1) Tipo de renovación, 2) trama (antes de elegir la facturación)
            await this.cargarTrama(fila, res, evidencia);
            ultimoPaso = 'carga de la trama';

            // 3) Modalidad de facturación
            if (fila.facturacionAnticipada) { await this.emision.facturacionAnticipada(); res.notas.push('Facturación anticipada marcada'); }
            if (fila.facturacionAcumulada || fila.facturacionMixta) {
                await this.emision.regulaMesVencido();
                if (fila.facturacionAcumulada) await this.emision.facturacionAcumulada();
                if (fila.facturacionMixta) await this.emision.facturacionMixta();
                res.notas.push(`REGULA MES VENCIDO + facturación ${fila.facturacionAcumulada ? 'acumulada' : 'mixta'} marcadas`);
            }
            if (fila.facturacionAnticipada || fila.facturacionAcumulada || fila.facturacionMixta) await evidencia('Modalidad de facturación seleccionada');
            ultimoPaso = 'modalidad de facturación';

            // 4) Procesar y forma de pago
            await this.emision.procesar();
            await this.esperarYManejarVentanas(fila, res, evidencia);
            ultimoPaso = 'procesar y forma de pago';

            // 5) Resultado: estado de la cotización y pólizas en Consulta de Cotización
            await this.verificarResultado(fila, res, evidencia);
        } catch (e) {
            res.veredicto = 'Fallo';
            res.detalle = `${(e as Error).message.split('\n')[0]} · Último paso completado: ${ultimoPaso}`;
            await evidencia('Captura del punto de fallo').catch(() => undefined);
            // Una ventana abierta bloquearía la fila siguiente
            if (await this.emision.hayVentana()) await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO).catch(() => undefined);
            return res;
        }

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

    private async cargarTrama(fila: FilaGeneralEmision, res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        if (!fila.tipoRenovacion) throw new Error('La fila no trae Tipo Renovacion');
        // Ante "error interno" al validar (la app deja el formulario sin renovación) se actualiza la página y se ingresa la data de nuevo (máx. 3 intentos)
        for (let intento = 1; intento <= 3; intento++) {
            if (intento > 1) {
                await this.page.reload();
                await this.emision.esperarListo();
                if (!(await this.emision.buscarCotizacion(fila.nroCotizacion))) throw new Error(`La aplicación no recargó la cotización ${fila.nroCotizacion} tras el error interno`);
                await this.cerrarAvisos(res);
            }
            // Primero la trama (la app avisa que falta la renovación y limpia el formulario), luego renovación y VALIDAR
            let mensaje = '';
            try {
                await this.emision.subirTrama(TRAMA);
                await this.mensajeVentana(res);
                await this.emision.seleccionarRenovacion(fila.tipoRenovacion);
                await this.emision.validarTrama();
                mensaje = await this.mensajeVentana(res);
            } catch (e) {
                mensaje = `fallo del paso: ${(e as Error).message.split('\n')[0]}`;
                await this.cerrarAvisos(res).catch(() => undefined);
            }
            await evidencia(intento === 1 ? 'Trama subida, tipo de renovación y validación' : `Trama subida, tipo de renovación y validación (intento ${intento})`);
            if (/valid[oó] correctamente/i.test(mensaje)) { res.notas.push(`Trama ${path.basename(TRAMA)} subida; renovación ${fila.tipoRenovacion}; validada correctamente${intento > 1 ? ` (intento ${intento})` : ''}`); return; }
            res.notas.push(`Validación de la trama (intento ${intento}): ${mensaje || '(sin mensaje)'}; se actualiza la página y se ingresa la data de nuevo`);
        }
        throw new Error('La aplicación respondió con error al validar la trama en 3 intentos');
    }

    /** Espera las ventanas posteriores a PROCESAR (confirmación, medio de pago, resultado) y las atiende según la forma de pago. */
    private async esperarYManejarVentanas(fila: FilaGeneralEmision, res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        const medio = MEDIOS_DE_PAGO[sinTildes(fila.formaPago)];
        if (fila.formaPago && !medio) throw new Error(`Forma de Pago "${fila.formaPago}" no reconocida (Credito/Directo, Cash, Transferencia o vacío)`);
        let pagoElegido = false;
        for (let vuelta = 1; vuelta <= 8; vuelta++) {
            if (!(await this.emision.esperarVentana(vuelta === 1 ? 25_000 : 10_000))) break;
            const texto = await this.emision.textoVentana();
            await evidencia(`Mensaje de la aplicación (${vuelta}): ${texto.slice(0, 60)}`);
            res.notas.push(`Mensaje ${vuelta}: ${texto}`);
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
                    await this.continuarPagoExterno(res, evidencia); return; }
            }
            // Avanza con el botón afirmativo; los de cancelar/cerrar se dejan para el final
            const pulsado = await this.emision.pulsarEnVentana(/^\s*(s[ií]|aceptar|continuar|confirmar|emitir|procesar|pagar|ok)\s*$/i)
                ?? await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO);
            res.notas.push(`Botón pulsado: ${pulsado ?? '(ninguno)'}`);
            await this.page.waitForTimeout(1_500);
            if (/p[oó]liza.*(generad|emitid)|se emiti[oó]|emisi[oó]n.*(correcta|exitosa)/i.test(texto) && !/error/i.test(texto)) break;
        }
        if (medio && !pagoElegido) {
            throw new Error(`No apareció la pantalla "Información del pago" para elegir ${fila.formaPago}`);
        }
        await this.page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
    }

    /** Cash/Transferencia: la app muestra "espere mientras generamos su código de pago" y envía a otra página (o pestaña); se espera a que cargue y se pulsa continuar/aceptar; si no hay botón, se actualiza la página. */
    private async continuarPagoExterno(res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        const contexto = this.page.context();
        const original = this.page;
        const botonDe = (p: Page) => p.getByRole('button', { name: /continuar|aceptar/i }).or(p.getByRole('link', { name: /continuar|aceptar/i })).first();
        let destino: Page = original;
        let boton = botonDe(original);
        let encontrado = false;
        const limite = Date.now() + 60_000;
        while (Date.now() < limite && !encontrado) {
            await original.waitForTimeout(2_000);
            const abiertas = contexto.pages();
            destino = abiertas[abiertas.length - 1];
            boton = botonDe(destino);
            encontrado = await boton.isVisible().catch(() => false);
        }
        res.evidencias.push({ nombre: `Página de pago${destino !== original ? ' (nueva pestaña)' : ''}`, imagen: await destino.screenshot({ fullPage: true }).catch(() => Buffer.alloc(0)) });
        if (encontrado) {
            res.notas.push(`Se pulsó "${(await boton.innerText().catch(() => 'continuar')).trim()}" en la página de pago (${destino.url().slice(0, 80)})`);
            await boton.click().catch(() => undefined);
            await destino.waitForTimeout(3_000).catch(() => undefined);
            res.evidencias.push({ nombre: 'Pantalla tras continuar el pago', imagen: await destino.screenshot({ fullPage: true }).catch(() => Buffer.alloc(0)) });
        } else {
            res.notas.push('La página de pago no mostró botón continuar/aceptar en 60 s: se actualizó la página');
            await destino.reload().catch(() => undefined);
            await destino.waitForTimeout(2_000).catch(() => undefined);
        }
        for (const p of contexto.pages()) if (p !== original) await p.close().catch(() => undefined);
        await original.bringToFront().catch(() => undefined);
        await evidencia('Pantalla tras el pago');
    }

    /** Valida el desenlace en Consulta de Cotización según "Genera Emision" y el resultado esperado. */
    private async verificarResultado(fila: FilaGeneralEmision, res: ResultadoFilaEmision, evidencia: (n: string) => Promise<number>) {
        await this.cerrarAvisos(res);
        await this.menuPage.irAConsultaCotizacion();
        let estado = await this.emision.consultarCotizacion(fila.nroCotizacion);
        // "Queda sombreado en verde pero tarda 1 min en actualizarse": se reconsulta hasta ver el verde (máx. ~90 s)
        const esperaVerde = /verde/i.test(fila.resultadoEsperado);
        for (let i = 0; i < 6 && esperaVerde && estado && estado.sombreado !== 'verde'; i++) {
            await this.page.waitForTimeout(15_000);
            estado = await this.emision.consultarCotizacion(fila.nroCotizacion);
        }
        await evidencia(`Consulta de Cotización ${fila.nroCotizacion}`);
        if (!estado) throw new Error(`La cotización ${fila.nroCotizacion} no aparece en Consulta de Cotización`);
        res.estadoCotizacion = estado;
        // Los números salen del mensaje final de la emisión; la grilla solo se usa si el mensaje no los trajo
        if (!res.polizaSalud && !res.polizaPension) { res.polizaSalud = estado.polizaSalud || estado.poliza || undefined; res.polizaPension = estado.polizaPension || undefined; }
        else if ((estado.polizaSalud && estado.polizaSalud !== res.polizaSalud) || (estado.polizaPension && estado.polizaPension !== res.polizaPension))
            res.notas.push(`La grilla de Consulta de Cotización muestra Salud ${estado.polizaSalud || '-'} / Pensión ${estado.polizaPension || '-'}`);
        const polizas = [res.polizaSalud && `Salud ${res.polizaSalud}`, res.polizaPension && `Pensión ${res.polizaPension}`].filter(Boolean).join(' / ');
        const resumen = `Estado ${estado.estado || '(vacío)'}, fila ${estado.sombreado}${polizas ? `, pólizas ${polizas}` : ', sin póliza'}`;

        if (fila.generaEmision) {
            if (polizas) res.detalle = resumen;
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
    private async mensajeVentana(res: ResultadoFilaEmision): Promise<string> {
        if (!(await this.emision.esperarVentana(4_000))) return '';
        const texto = await this.emision.textoVentana();
        res.notas.push(`Mensaje de la aplicación: ${texto}`);
        await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO).catch(() => this.page.keyboard.press('Escape'));
        await this.page.waitForTimeout(500);
        return texto;
    }
    private async cerrarAvisos(res: ResultadoFilaEmision) {
        while (await this.emision.hayVentana()) {
            res.notas.push(`Aviso al cargar la cotización: ${await this.emision.textoVentana()}`);
            if (!(await this.emision.pulsarEnVentana(CUALQUIER_BOTON_AFIRMATIVO).catch(() => undefined))) break;
            await this.page.waitForTimeout(500);
        }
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
