import fs from 'fs';
import { expect } from '@playwright/test';
import { DataTable } from 'playwright-bdd';
import { Given, When, Then } from '../fixtures/fixture';
import { credencialesSctr, environment } from '../support/environment';
import { crearExcelCotizacionSctr, normalizarTexto } from '../support/data/cotizacion-sctr.excel';
import { registrarCotizaciones } from '../support/sctr/registro-cotizaciones';
import { opcionProductoApp, SeccionSctr } from '../pages/sctr-cotizador.page';
import { CotizacionSctrFlow, ResultadoEjecucionSctr } from '../flows/cotizacion-sctr.flow';

function resultadoDe(flow: CotizacionSctrFlow): ResultadoEjecucionSctr {
    if (!flow.resultado) throw new Error('La ejecución de la cotización SCTR no se inició');
    return flow.resultado;
}

function filaDe(flow: CotizacionSctrFlow, indice: number) {
    const fila = resultadoDe(flow).filas.find((f) => f.indice === indice);
    if (!fila) throw new Error(`La fila ${indice} no se procesó`);
    return fila;
}

function seccionDe(nombre: string): SeccionSctr {
    return normalizarTexto(nombre) === 'salud' ? 'SALUD' : 'PENSIÓN';
}

// ---------- Dado ----------
Given('un usuario comercial autorizado para cotizar SCTR', async ({ cotizacionSctrFlow }) => {
    cotizacionSctrFlow.usarCredenciales(credencialesSctr());
});

Given('un usuario inexistente {string} con contraseña {string}',
    async ({ cotizacionSctrFlow }, usuario: string, contrasena: string) => {
        cotizacionSctrFlow.usarCredenciales({ usuario, contrasena });
    });

/** Tabla vertical: | Campo | Fila 1 | Fila 2 | … ; crea el Excel (plantilla SCTR-General) dentro de test-results. */
Given('un Excel de cotización SCTR con las filas:', async ({ cotizacionSctrFlow, $testInfo }, tabla: DataTable) => {
    const [encabezado, ...campos] = tabla.raw();
    const filas = encabezado.slice(1).map((_, i) => Object.fromEntries(campos.map((c) => [c[0], c[i + 1] ?? ''])));
    const ruta = $testInfo.outputPath('cotizacion-sctr.xlsx');
    crearExcelCotizacionSctr(ruta, filas);
    cotizacionSctrFlow.usarExcel(ruta);
    await $testInfo.attach('Excel de entrada', { path: ruta, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
});

/** Excel con formato incorrecto (TC-SCTR-1-010): un archivo de texto con extensión .xlsx. */
Given('un archivo de texto renombrado a {string} como Excel de cotización SCTR', async ({ cotizacionSctrFlow, $testInfo }, nombre: string) => {
    const ruta = $testInfo.outputPath(nombre);
    fs.writeFileSync(ruta, 'Este archivo es texto plano con extensión .xlsx; no es un libro de Excel.\n', 'utf-8');
    cotizacionSctrFlow.usarExcel(ruta);
    await $testInfo.attach('Excel de entrada (texto renombrado)', { path: ruta, contentType: 'text/plain' });
});

// ---------- Cuando ----------
When('se inicia la ejecución de la cotización SCTR', async ({ cotizacionSctrFlow, $testInfo }) => {
    const r = await cotizacionSctrFlow.ejecutar();
    const caso = $testInfo.tags.find((t) => /^@TC-/.test(t))?.slice(1) ?? $testInfo.title;

    // Reporte de ejecución (REQ-10), sin imágenes ni credenciales
    const resumen = {
        fechaHora: r.fechaHora, resultadoGlobal: r.resultadoGlobal, causa: r.causa, mensaje: r.mensaje,
        hitos: r.hitos, autenticaciones: r.autenticaciones, lecturasExcel: r.lecturasExcel,
        filas: r.filas.map((f) => ({
            indice: f.indice, resultado: f.resultado, numeroCotizacion: f.numeroCotizacion, observacion: f.observacion,
            causa: f.causa, mensaje: f.mensaje, notas: f.notas,
            validaciones: f.validaciones.map((v) => ({ momento: v.momento, mensaje: v.mensaje })), datos: f.datos, estado: f.estado,
        })),
    };
    await $testInfo.attach('Reporte de ejecución SCTR', { body: JSON.stringify(resumen, null, 2), contentType: 'application/json' });
    console.log(`[SCTR] ${caso} · global ${r.resultadoGlobal}${r.causa ? ` (${r.causa})` : ''} · ` +
        (r.filas.map((f) => `fila ${f.indice}: ${f.resultado}${f.numeroCotizacion ? ` N° ${f.numeroCotizacion}` : ''}` +
            `${f.observacion ? ` · ${f.observacion}` : ''}${f.validaciones.length ? ` · validaciones: ${f.validaciones.map((v) => v.mensaje).join(' / ')}` : ''}` +
            `${f.notas.length ? ` · notas: ${f.notas.join(' / ')}` : ''}${f.causa ? ` · ${f.causa}` : ''}`).join(' | ') || 'sin filas'));
    if (r.capturaFallo) await $testInfo.attach('Captura del punto de fallo', { body: r.capturaFallo, contentType: 'image/png' });
    for (const e of r.evidencias) await $testInfo.attach(e.nombre, { body: e.imagen, contentType: 'image/png' });
    for (const f of r.filas) {
        for (const e of f.evidencias) await $testInfo.attach(e.nombre, { body: e.imagen, contentType: 'image/png' });
        for (const [i, v] of f.validaciones.entries()) {
            await $testInfo.attach(`Fila ${f.indice} - Validación ${i + 1} (${v.momento})`, { body: v.captura, contentType: 'image/png' });
        }
        if (f.capturaFallo) await $testInfo.attach(`Fila ${f.indice} - Captura del punto de fallo`, { body: f.capturaFallo, contentType: 'image/png' });
    }
    const creadas = registrarCotizaciones(environment.nombre, r.filas.filter((f) => f.numeroCotizacion || f.observacion)
        .map((f) => ({ caso, fila: f.indice, producto: f.datos.productos, numero: f.numeroCotizacion ?? '(sin número)' })));
    if (creadas) await $testInfo.attach('Cotizaciones creadas', { body: creadas, contentType: 'text/plain' });
});

// ---------- Entonces: autenticación y Excel ----------
Then('la autenticación ocurre una sola vez y antes de leer el Excel', async ({ cotizacionSctrFlow }) => {
    const r = resultadoDe(cotizacionSctrFlow);
    expect(r.autenticaciones, 'peticiones de autenticación a la aplicación').toBe(1);
    expect(r.hitos.indexOf('autenticación'), 'hito de autenticación').toBe(0);
    expect(r.hitos.indexOf('lectura Excel'), 'el Excel se lee después de autenticar').toBeGreaterThan(r.hitos.indexOf('autenticación'));
    expect(r.lecturasExcel).toBe(1);
});

Then('el Excel se lee después de la autenticación', async ({ cotizacionSctrFlow }) => {
    const r = resultadoDe(cotizacionSctrFlow);
    expect(r.hitos.slice(0, 2)).toEqual(['autenticación', 'lectura Excel']);
});

Then('la fila {int} se procesa en la sesión iniciada sin volver a autenticar', async ({ cotizacionSctrFlow }, indice: number) => {
    const r = resultadoDe(cotizacionSctrFlow);
    filaDe(cotizacionSctrFlow, indice);
    expect(r.hitos.indexOf(`fila ${indice}`), 'la fila se procesa después de leer el Excel').toBeGreaterThan(r.hitos.indexOf('lectura Excel'));
    expect(r.autenticaciones, 'no se vuelve a autenticar al procesar la fila').toBe(1);
    expect(r.regresosAlLogin, 'la aplicación no vuelve al login durante la fila').toBe(0);
});

Then('la aplicación muestra el mensaje de error de credencial inválida', async ({ sctrLoginPage }) => {
    await sctrLoginPage.validarMensajeErrorVisible();
});

Then('el reporte registra la causa, el mensaje de la aplicación y la captura del punto de fallo', async ({ cotizacionSctrFlow, $testInfo }) => {
    const r = resultadoDe(cotizacionSctrFlow);
    expect(r.causa, 'causa del error').toMatch(/autenticaci/i);
    expect(r.mensaje?.trim(), 'mensaje de la aplicación').toBeTruthy();
    expect(r.capturaFallo, 'captura del punto de fallo').toBeDefined();
    expect($testInfo.attachments.map((a) => a.name)).toContain('Captura del punto de fallo');
});

Then('la ejecución finaliza sin leer el Excel', async ({ cotizacionSctrFlow }) => {
    const r = resultadoDe(cotizacionSctrFlow);
    expect(r.lecturasExcel).toBe(0);
    expect(r.hitos).not.toContain('lectura Excel');
});

Then('no se procesa ninguna fila', async ({ cotizacionSctrFlow }) => {
    expect(resultadoDe(cotizacionSctrFlow).filas).toHaveLength(0);
});

Then('el resultado global de la ejecución es {string}', async ({ cotizacionSctrFlow }, esperado: string) => {
    const r = resultadoDe(cotizacionSctrFlow);
    expect(r.resultadoGlobal, `causa: ${r.causa ?? '-'}`).toBe(esperado);
});

// ---------- Entonces: formulario por fila ----------
Then('en la fila {int} el producto {string} queda seleccionado', async ({ cotizacionSctrFlow }, indice: number, producto: string) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.estado, `la fila no llegó al cálculo: ${fila.causa ?? ''}`).toBeDefined();
    expect(normalizarTexto(fila.estado!.producto)).toBe(normalizarTexto(opcionProductoApp(producto)));
});

Then('en la fila {int} el Tipo de Tasa {string} queda seleccionado', async ({ cotizacionSctrFlow }, indice: number, tipoTasa: string) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.estado, `la fila no llegó al cálculo: ${fila.causa ?? ''}`).toBeDefined();
    expect(normalizarTexto(fila.estado!.tipoTasa)).toBe(normalizarTexto(tipoTasa));
});

Then('en la fila {int} cada tarifario mostrado queda con el valor de la fila', async ({ cotizacionSctrFlow }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.estado, `la fila no llegó al cálculo: ${fila.causa ?? ''}`).toBeDefined();
    const mostrados = Object.entries(fila.estado!.tarifarios);
    expect(mostrados.length, 'tarifarios mostrados').toBeGreaterThan(0);
    for (const [seccion, valor] of mostrados) {
        const esperado = seccion === 'SALUD' ? fila.datos.tarifarioSalud : fila.datos.tarifarioPension;
        if (!esperado) { expect(valor, `Tarifario ${seccion} (primero de la lista)`).not.toBe(''); continue; }
        expect(normalizarTexto(valor), `Tarifario ${seccion}`).toBe(normalizarTexto(esperado));
    }
});

Then('en la fila {int} no se marca Prima Mínima Propuesta en la sección {string}', async ({ cotizacionSctrFlow }, indice: number, seccion: string) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.estado, `la fila no llegó al cálculo: ${fila.causa ?? ''}`).toBeDefined();
    const prima = fila.estado!.primaMinima[seccionDe(seccion)];
    expect(prima, `la sección ${seccion} no se mostró`).toBeDefined();
    expect(prima!.marcada, 'casilla Prima Mínima Propuesta').toBe(false);
    expect(prima!.valor, 'valor de Prima Mínima Propuesta').toBe('');
});

// ---------- Entonces: número y resultado ----------
Then('la fila {int} obtiene un número de cotización no nulo ni vacío', async ({ cotizacionSctrFlow }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.numeroCotizacion?.trim(), `causa: ${fila.causa ?? '-'}; mensaje: ${fila.mensaje ?? '-'}`).toBeTruthy();
});

Then('la fila {int} termina en {string}', async ({ cotizacionSctrFlow }, indice: number, esperado: string) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.resultado, `causa: ${fila.causa ?? '-'}; mensaje: ${fila.mensaje ?? '-'}`).toBe(esperado);
});

Then('cada fila selecciona su producto', async ({ cotizacionSctrFlow }) => {
    for (const fila of resultadoDe(cotizacionSctrFlow).filas) {
        expect(fila.estado, `fila ${fila.indice} no llegó al cálculo: ${fila.causa ?? ''}`).toBeDefined();
        expect(normalizarTexto(fila.estado!.producto), `producto de la fila ${fila.indice}`)
            .toBe(normalizarTexto(opcionProductoApp(fila.datos.productos)));
    }
});

Then('cada fila obtiene su número de cotización no nulo ni vacío', async ({ cotizacionSctrFlow }) => {
    for (const fila of resultadoDe(cotizacionSctrFlow).filas) {
        expect(fila.numeroCotizacion?.trim(), `fila ${fila.indice}: ${fila.causa ?? '-'}`).toBeTruthy();
    }
});

Then('las {int} filas terminan en {string}', async ({ cotizacionSctrFlow }, total: number, esperado: string) => {
    const filas = resultadoDe(cotizacionSctrFlow).filas;
    expect(filas).toHaveLength(total);
    for (const fila of filas) expect(fila.resultado, `fila ${fila.indice}: ${fila.causa ?? '-'}`).toBe(esperado);
});

// ---------- Entonces: Ola 2 ----------
function estadoDe(flow: CotizacionSctrFlow, indice: number) {
    const fila = filaDe(flow, indice);
    expect(fila.estado, `la fila no llegó al cálculo: ${fila.causa ?? ''}`).toBeDefined();
    return { fila, estado: fila.estado! };
}
const mismoNumero = (a: string, b: string) => a !== '' && b !== '' && Number(a) === Number(b);

Then('en la fila {int} la Oficina Comercial {string} queda seleccionada', async ({ cotizacionSctrFlow }, indice: number, oficina: string) => {
    expect(normalizarTexto(estadoDe(cotizacionSctrFlow, indice).estado.oficina)).toBe(normalizarTexto(oficina));
});

Then('en la fila {int} la {string} queda ingresada con {string}', async ({ cotizacionSctrFlow }, indice: number, propuesta: string, valor: string) => {
    const p = estadoDe(cotizacionSctrFlow, indice).estado.propuestas[seccionDe(propuesta.replace(/^propuesta\s+/i, ''))];
    expect(p, `la aplicación no muestra ${propuesta}`).toBeDefined();
    expect(p!.marcada, `casilla PROPUESTA de ${propuesta}`).toBe(true);
    expect(mismoNumero(p!.valor, valor), `${propuesta}: "${p!.valor}" vs "${valor}"`).toBe(true);
});

Then('en la fila {int} la {string} no se ingresa y la fila continúa', async ({ cotizacionSctrFlow }, indice: number, propuesta: string) => {
    const { fila, estado } = estadoDe(cotizacionSctrFlow, indice);
    const p = estado.propuestas[seccionDe(propuesta.replace(/^propuesta\s+/i, ''))];
    expect(!p || (!p.marcada && (p.valor === '' || Number(p.valor) === 0)), `${propuesta} se ingresó: ${JSON.stringify(p)}`).toBe(true);
    expect(fila.notas.some((n) => normalizarTexto(n).includes(normalizarTexto(`no se ingreso ${propuesta}`))), `nota de la fila: ${fila.notas.join(' / ')}`).toBe(true);
});

Then('en la fila {int} cada categoría queda con su cantidad de trabajadores y su monto de planilla', async ({ cotizacionSctrFlow }, indice: number) => {
    const { fila, estado } = estadoDe(cotizacionSctrFlow, indice);
    for (const [categoria, esperado] of Object.entries(fila.datos.categorias)) {
        const real = estado.categorias[categoria];
        expect(mismoNumero(real.trabajadores, esperado.trabajadores), `${categoria} trabajadores: "${real.trabajadores}" vs "${esperado.trabajadores}"`).toBe(true);
        expect(mismoNumero(real.planilla, esperado.planilla), `${categoria} planilla: "${real.planilla}" vs "${esperado.planilla}"`).toBe(true);
    }
});

Then('en la fila {int} se marca Prima Mínima Propuesta en la sección {string} con {string}', async ({ cotizacionSctrFlow }, indice: number, seccion: string, valor: string) => {
    const prima = estadoDe(cotizacionSctrFlow, indice).estado.primaMinima[seccionDe(seccion)];
    expect(prima, `la sección ${seccion} no se mostró`).toBeDefined();
    expect(prima!.marcada, 'casilla Prima Mínima Propuesta').toBe(true);
    expect(mismoNumero(prima!.valor, valor), `valor "${prima!.valor}" vs "${valor}"`).toBe(true);
});

Then('en la fila {int} el valor de {string} se ignora y no se ingresa', async ({ cotizacionSctrFlow }, indice: number, columna: string) => {
    const { fila, estado } = estadoDe(cotizacionSctrFlow, indice);
    const otra: SeccionSctr = /ms$/i.test(columna) ? 'SALUD' : 'PENSIÓN';
    expect(estado.primaMinima[otra], `la sección ${otra} no debería mostrarse`).toBeUndefined();
    expect(fila.notas.some((n) => n.includes(`Se ignoró ${columna}`)), `nota de la fila: ${fila.notas.join(' / ')}`).toBe(true);
});

Then('en la fila {int} la casilla Trabajos en Mina queda marcada', async ({ cotizacionSctrFlow }, indice: number) => {
    expect(estadoDe(cotizacionSctrFlow, indice).estado.trabajosEnMina).toBe(true);
});

Then('en la fila {int} los resultados del cálculo se muestran y se capturan', async ({ cotizacionSctrFlow }, indice: number) => {
    const { fila } = estadoDe(cotizacionSctrFlow, indice);
    expect(fila.evidencias.map((e) => e.nombre)).toContain(`Fila ${indice} - Cálculo de primas y validación de resultados`);
});

Then('en la fila {int} se obtiene el número de cotización y el mensaje de pendiente de aprobación por el área técnica', async ({ cotizacionSctrFlow }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    const detalle = `causa: ${fila.causa ?? '-'}; mensaje: ${fila.mensaje ?? '-'}`;
    expect(fila.numeroCotizacion?.trim(), `número de cotización no nulo ni vacío (${detalle})`).toMatch(/^\d+$/);
    expect(fila.observacion ?? '', `mensaje de pendiente de aprobación por el área técnica (${detalle})`)
        .toMatch(/pendiente\s+de\s+aprobaci[oó]n[\s\S]*t[eé]cnica/i);
    expect(fila.evidencias.map((e) => e.nombre)).toContain(`Fila ${indice} - Generación de cotización y número`);
});

Then('en la fila {int} se registran el número de cotización y la observación de aprobación por técnica', async ({ cotizacionSctrFlow }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.numeroCotizacion).toMatch(/^\d+$/);
    expect(fila.observacion).toMatch(/^Pendiente de aprobación por el área técnica: .+/);
});

// ---------- Entonces: negativos (Ola 2) y Excel inválido ----------
Then('la autenticación ocurre una sola vez antes de intentar leer el Excel', async ({ cotizacionSctrFlow }) => {
    const r = resultadoDe(cotizacionSctrFlow);
    expect(r.autenticaciones, 'peticiones de autenticación a la aplicación').toBe(1);
    expect(r.hitos[0], 'primer hito').toBe('autenticación');
    expect(r.lecturasExcel, 'intentos de lectura del Excel').toBe(1);
});

Then('el reporte registra la causa y el detalle del Excel inválido, sin captura', async ({ cotizacionSctrFlow, $testInfo }) => {
    const r = resultadoDe(cotizacionSctrFlow);
    expect(r.causa ?? '', 'causa del error').toMatch(/^Excel inválido: .+/);
    expect(r.capturaFallo, 'error fuera de la aplicación: sin captura (C3)').toBeUndefined();
    expect($testInfo.attachments.map((a) => a.name)).not.toContain('Captura del punto de fallo');
});

Then('la fila {int} se registra como inválida por el framework, sin captura y sin usar la aplicación', async ({ cotizacionSctrFlow }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.resultado).toBe('Fallo');
    expect(fila.causa ?? '', 'causa y detalle del framework').toMatch(/^Fila inválida \(framework\): .+/);
    expect(fila.capturaFallo, 'sin captura (C3)').toBeUndefined();
    expect(fila.evidencias, 'la aplicación no se usa para la fila').toHaveLength(0);
});

Then('la causa de la fila {int} menciona {string}', async ({ cotizacionSctrFlow }, indice: number, texto: string) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(normalizarTexto(fila.causa ?? ''), `causa: ${fila.causa ?? '-'}`).toContain(normalizarTexto(texto));
});

Then('la fila {int} se registra como fallida con la causa y la captura del punto de fallo', async ({ cotizacionSctrFlow, $testInfo }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.resultado).toBe('Fallo');
    expect(fila.causa ?? '', 'causa').not.toMatch(/^Fila inválida \(framework\)/);
    expect(fila.causa?.trim(), 'causa').toBeTruthy();
    expect(fila.capturaFallo?.length, 'captura del punto de fallo').toBeGreaterThan(0);
    expect($testInfo.attachments.map((a) => a.name)).toContain(`Fila ${indice} - Captura del punto de fallo`);
    expect(fila.numeroCotizacion, 'la fila fallida no genera cotización').toBeUndefined();
});

Then('la fila {int} registra el mensaje de la aplicación', async ({ cotizacionSctrFlow }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.mensaje?.trim(), `mensaje de la aplicación (causa: ${fila.causa ?? '-'})`).toBeTruthy();
});

Then('la causa de la fila {int} no corresponde a un contratante inexistente', async ({ cotizacionSctrFlow }, indice: number) => {
    const fila = filaDe(cotizacionSctrFlow, indice);
    expect(fila.causa ?? '').not.toMatch(/contratante no encontrado|no hay informaci[oó]n/i);
});

Then('el framework envía el Tipo Documento a la aplicación sin filtrarlo', async ({ cotizacionSctrFlow }) => {
    const fila = filaDe(cotizacionSctrFlow, 1);
    // REQ-5.1: el framework no valida el tipo de documento; la fila llega a la aplicación (no es una fila inválida del framework)
    expect(fila.causa ?? '', `causa: ${fila.causa ?? '-'}`).not.toMatch(/^Fila inválida \(framework\)/);
    expect(fila.causa ?? '').toMatch(/^Tipo Documento /);
});
