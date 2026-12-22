'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { renderHtml } = require('./report-template.cjs');

const STATUS_LABELS = {
  passed: 'Aprobado',
  failed: 'Fallido',
  timedOut: 'Tiempo agotado',
  skipped: 'Omitido',
  interrupted: 'Interrumpido',
};

const IMAGE_EXTENSIONS = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function summarize(tests) {
  return tests.reduce((counts, test) => {
    counts[test.status] = (counts[test.status] || 0) + 1;
    return counts;
  }, {});
}

function caseNumber(test) {
  const match = `${test.caseId || ''} ${test.title || ''} ${test.titlePath || ''}`.match(/CP-(\d{3,})/i);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function sortTestsByCaseId(tests) {
  return [...tests].sort((left, right) => {
    const leftNumber = caseNumber(left);
    const rightNumber = caseNumber(right);
    if (leftNumber !== rightNumber) return leftNumber - rightNumber;
    return String(left.caseId || left.title || '').localeCompare(String(right.caseId || right.title || ''), 'es', { numeric: true });
  });
}

function caseIdOf(test) {
  const tags = (test.tags || []).map((tag) => String(tag).replace(/^@/, ''));
  const tagged = tags.find((tag) => /^(TC-|CP-)[\w-]+$/i.test(tag));
  if (tagged) return tagged.toUpperCase();
  const match = `${test.title || ''}`.match(/\b(CP-\d{3,}|TC-[\w-]+)/i);
  return match ? match[1].toUpperCase() : '';
}

// Un escenario que recorre varias filas de Excel (SCTR General) adjunta un JSON con el veredicto
// de cada fila. Se expande en un caso por fila para que el reporte muestre Pasó/Falló por CP.
const ROW_REPORT_NAME = 'Reporte de ejecución SCTR General';

function rowStatus(verdict, omitted) {
  if (omitted || /omitid/i.test(verdict)) return 'skipped';
  if (/fallo|error/i.test(verdict) && !/éxito|exito/i.test(verdict)) return 'failed';
  return 'passed';
}

function expandRows(tests) {
  const expanded = [];
  for (const test of tests) {
    const report = test.rowReport;
    if (!report || !Array.isArray(report.filas) || !report.filas.length) {
      expanded.push(test);
      continue;
    }
    const images = (test.attachments || []).filter((item) => item.contentType?.startsWith('image/'));
    const used = new Set();
    const perRowDuration = Math.round((test.durationMs || 0) / report.filas.length);
    for (const row of report.filas) {
      const prefix = `${row.nro} - `;
      const own = images.filter((item) => String(item.name || '').startsWith(prefix));
      own.forEach((item) => used.add(item));
      const notes = [
        row.detalle,
        row.omitida ? `Omitida: ${row.omitida}` : '',
        row.resultadoEsperado ? `Resultado esperado: ${row.resultadoEsperado}` : '',
      ].filter(Boolean).map((description) => ({ type: 'nota', description }));
      expanded.push({
        ...test,
        id: `${test.id}:${row.nro}`,
        rowReport: undefined,
        caseId: row.nro,
        title: row.nombreCaso || `${row.nro} · ${row.usuario || 'usuario'}${row.resultadoEsperado ? ` — ${row.resultadoEsperado}` : ''}`,
        usuario: row.usuario || '',
        status: rowStatus(row.veredicto, row.omitida),
        verdict: row.veredicto,
        numeroCotizacion: row.numeroCotizacion || '',
        generaCotizacion: row.generaCotizacion,
        excelRow: row.filaExcel,
        durationMs: perRowDuration,
        attempts: 1,
        annotations: notes,
        attachments: own.map((item) => ({ ...item, name: String(item.name).slice(prefix.length) })),
      });
    }
    const general = images.filter((item) => !used.has(item));
    const sessionErrors = report.erroresDeSesion || [];
    if (general.length || sessionErrors.length) {
      expanded.push({
        ...test,
        id: `${test.id}:general`,
        rowReport: undefined,
        caseId: 'GENERAL',
        title: 'Sesiones y evidencias generales de la corrida',
        status: sessionErrors.length ? 'failed' : 'passed',
        durationMs: 0,
        annotations: sessionErrors.map((error) => ({ type: 'nota', description: `Fallo de autenticación (${error.usuario}): ${error.causa}` })),
        attachments: general,
      });
    }
  }
  return expanded;
}

function formatDuration(milliseconds) {
  if (milliseconds < 1000) return `${milliseconds} ms`;
  return `${(milliseconds / 1000).toFixed(1)} s`;
}

function safeFilePart(value) {
  return String(value || 'evidencia')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'evidencia';
}


async function attachInlineEvidence(summary, sourceDir, outputDir, compress) {
  const sourceRoot = path.resolve(sourceDir);
  const destinationRoot = path.resolve(outputDir);
  const tests = [];

  for (const test of summary.tests || []) {
    const attachments = [];
    for (const attachment of test.attachments || []) {
      if (!IMAGE_EXTENSIONS[attachment.contentType] || !attachment.file) {
        attachments.push(attachment);
        continue;
      }

      const sourcePath = path.resolve(sourceRoot, attachment.file);
      const relativeSource = path.relative(sourceRoot, sourcePath);
      if (!relativeSource || relativeSource.startsWith('..') || path.isAbsolute(relativeSource)) {
        throw new Error(`Ruta de evidencia fuera de reports/: ${attachment.file}`);
      }

      const body = await fs.readFile(sourcePath);
      const destinationPath = path.resolve(destinationRoot, attachment.file);
      const relativeDestination = path.relative(destinationRoot, destinationPath);
      if (relativeDestination.startsWith('..') || path.isAbsolute(relativeDestination)) {
        throw new Error(`Ruta de evidencia fuera de outputDir: ${attachment.file}`);
      }
      if (sourcePath !== destinationPath) {
        await fs.mkdir(path.dirname(destinationPath), { recursive: true });
        await fs.writeFile(destinationPath, body);
      }

      const comprimida = compress ? await compress(body).catch(() => null) : null;
      attachments.push({
        ...attachment,
        dataUrl: comprimida || `data:${attachment.contentType};base64,${body.toString('base64')}`,
      });
    }
    tests.push({ ...test, attachments });
  }

  return { ...summary, tests };
}

async function generateReports(summary, outputDir, options = {}) {
  const resolvedOutputDir = path.resolve(outputDir);
  await fs.mkdir(resolvedOutputDir, { recursive: true });

  const jsonPath = path.join(resolvedOutputDir, 'playwright-results.json');
  const htmlPath = path.join(resolvedOutputDir, 'playwright-report.html');
  const pdfPath = path.join(resolvedOutputDir, 'playwright-report.pdf');
  const normalizedSummary = {
    ...summary,
    tests: sortTestsByCaseId(expandRows(summary.tests || [])),
    counts: summarize(expandRows(summary.tests || [])),
  };
  // Chromium de Playwright primero: con Chrome (channel 'chrome') en headless, evaluate con capturas grandes
  // se cuelga a veces en Windows y el reporte nunca termina de generarse.
  const browser = await chromium.launch({ headless: true })
    .catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
  const tempHtmlPath = path.join(resolvedOutputDir, '.reporte-temporal.html');
  try {
    // Las capturas de pantalla completa en PNG hacen un HTML de cientos de MB que tumba a Chromium:
    // se reducen a JPEG (ancho máx. 1100 px) antes de incrustarlas en el HTML y el PDF.
    const lienzo = await browser.newPage();
    await lienzo.setContent('<canvas id="c"></canvas>');
    const comprimir = (body) => lienzo.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const escala = Math.min(1, 1100 / img.naturalWidth);
      const canvas = document.getElementById('c');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.72);
    }, `data:image/png;base64,${body.toString('base64')}`);
    // Si una captura no se comprime en 30 s se incrusta tal cual (el reporte siempre termina)
    let lienzoColgado = false;
    const compress = async (body) => {
      if (lienzoColgado) return `data:image/png;base64,${body.toString('base64')}`;
      let timer;
      const limite = new Promise((resolve) => { timer = setTimeout(() => resolve(null), 30_000); });
      const r = await Promise.race([comprimir(body).catch(() => null), limite]);
      clearTimeout(timer);
      if (r) return r;
      lienzoColgado = true;
      console.warn('[pdf-report-kit] Una captura no se pudo comprimir en 30 s: las capturas se incrustan sin comprimir.');
      return `data:image/png;base64,${body.toString('base64')}`;
    };

    const summaryWithEvidence = await attachInlineEvidence(
      normalizedSummary,
      options.attachmentsBaseDir || resolvedOutputDir,
      resolvedOutputDir,
      compress,
    );
    await Promise.race([lienzo.close().catch(() => undefined), new Promise((r) => setTimeout(r, 5_000))]);
    const logo = await fs.readFile(path.join(__dirname, 'logo', 'logo.png'));
    const logoDataUrl = `data:image/png;base64,${logo.toString('base64')}`;
    const reportHtml = renderHtml(summaryWithEvidence, logoDataUrl);

    await fs.writeFile(jsonPath, `${JSON.stringify(normalizedSummary, null, 2)}\n`, 'utf8');
    await fs.writeFile(htmlPath, reportHtml, 'utf8');

    // El PDF se arma cargando el HTML desde un archivo (setContent con cientos de MB cierra el navegador)
    await fs.copyFile(htmlPath, tempHtmlPath);
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.goto(pathToFileURL(tempHtmlPath).href, { waitUntil: 'load', timeout: 180_000 });
    await page.pdf({
      path: pdfPath,
      format: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '14mm', left: '0' },
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: '<div style="width:100%;padding:0 12mm;color:#71818d;font:9px Arial;text-align:right">Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>',
    });
  } finally {
    await fs.rm(tempHtmlPath, { force: true }).catch(() => undefined);
    await browser.close();
  }

  return { jsonPath, htmlPath, pdfPath };
}

class PdfReportKitReporter {
  constructor(options = {}) {
    if (!options.outputDir) throw new Error('pdf-report-kit requiere la opción outputDir.');
    this.projectName = options.projectName || 'Playwright';
    this.projectType = options.projectType || 'web';
    this.outputDir = options.outputDir;
    this.tests = new Map();
    this.pendientes = [];
    this.startedAt = null;
  }

  onBegin(_config, _suite) {
    this.startedAt = new Date();
  }

  async onTestEnd(test, result) {
    // Playwright no espera a onTestEnd antes de onEnd: se guarda la promesa para esperarla al final
    const pendiente = this.registrarTest(test, result);
    this.pendientes.push(pendiente.catch(() => undefined));
    try { await pendiente; } catch (error) { console.error(`[pdf-report-kit] No se pudo registrar el test: ${error && error.stack || error}`); }
  }

  async registrarTest(test, result) {
    const project = test.parent.project();
    const current = this.tests.get(test.id) || {
      id: test.id,
      title: test.title,
      titlePath: test.titlePath().join(' › '),
      project: project?.name || 'default',
      file: path.relative(process.cwd(), test.location.file),
      line: test.location.line,
      suite: test.parent?.title || '',
      caseId: caseIdOf(test),
      startedAt: result.startTime ? new Date(result.startTime).toISOString() : null,
      expectedStatus: test.expectedStatus,
      attempts: 0,
      retries: 0,
      durationMs: 0,
      errorCount: 0,
    };
    current.attempts += 1;
    current.retries = Math.max(current.retries, result.retry || 0);
    current.durationMs += result.duration || 0;
    current.errorCount += (result.errors || []).length;
    current.status = result.status;
    current.annotations = (result.annotations || []).map((annotation) => ({
      type: String(annotation.type || ''),
      description: String(annotation.description || ''),
    }));

    const attachments = [];
    for (const [index, attachment] of (result.attachments || []).entries()) {
      if (attachment.name === ROW_REPORT_NAME && attachment.body) {
        try { current.rowReport = JSON.parse(Buffer.from(attachment.body).toString('utf8')); } catch { /* JSON inválido: se ignora */ }
        continue;
      }
      const extension = IMAGE_EXTENSIONS[attachment.contentType];
      if (!extension) continue;

      let body = attachment.body ? Buffer.from(attachment.body) : null;
      if (!body && attachment.path) body = await fs.readFile(attachment.path).catch(() => null);
      if (!body) continue;

      const attempt = String((result.retry || 0) + 1).padStart(2, '0');
      const sequence = String(index + 1).padStart(2, '0');
      const workerIndex = Number.isInteger(result.workerIndex) ? result.workerIndex : 0;
      const workerDirectory = `worker-${String(workerIndex).padStart(2, '0')}`;
      const filename = `${safeFilePart(test.title)}-${safeFilePart(test.id).slice(0, 20)}-attempt-${attempt}-${sequence}${extension}`;
      const relativeFile = path.posix.join('evidence', workerDirectory, filename);
      const destination = path.resolve(this.outputDir, relativeFile);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, body);
      attachments.push({
        name: attachment.name || `Evidencia ${sequence}`,
        contentType: attachment.contentType,
        file: relativeFile,
      });
    }
    current.attachments = attachments;
    this.tests.set(test.id, current);
  }

  async onEnd(result) {
    await Promise.all(this.pendientes);
    const summary = {
      schemaVersion: 1,
      projectName: this.projectName,
      projectType: this.projectType,
      environment: process.env.ENV || null,
      runStatus: result.status,
      generatedAt: new Date().toISOString(),
      startedAt: this.startedAt?.toISOString() || null,
      tests: [...this.tests.values()],
    };
    const outputs = await generateReports(summary, this.outputDir);
    console.log(`[pdf-report-kit] HTML: ${outputs.htmlPath}`);
    console.log(`[pdf-report-kit] PDF: ${outputs.pdfPath}`);
  }
}

module.exports = PdfReportKitReporter;
module.exports.generateReports = generateReports;
module.exports.renderHtml = renderHtml;

if (require.main === module) {
  const args = process.argv.slice(2);
  const valueAfter = (name) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const inputPath = valueAfter('--input');
  const outputDir = valueAfter('--output');

  if (!inputPath || !outputDir) {
    console.error('Uso: node reporter.cjs --input <playwright-results.json> --output <carpeta-reports>');
    process.exitCode = 2;
  } else {
    fs.readFile(path.resolve(inputPath), 'utf8')
      .then((content) => JSON.parse(content))
      .then((summary) => generateReports(summary, path.resolve(outputDir), {
        attachmentsBaseDir: path.dirname(path.resolve(inputPath)),
      }))
      .then((outputs) => {
        console.log(`[pdf-report-kit] HTML: ${outputs.htmlPath}`);
        console.log(`[pdf-report-kit] PDF: ${outputs.pdfPath}`);
      })
      .catch((error) => {
        console.error(`[pdf-report-kit] No se pudieron generar los reportes: ${error.message}`);
        process.exitCode = 1;
      });
  }
}
