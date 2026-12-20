'use strict';

// Plantilla HTML/PDF del reporte funcional. Réplica del diseño de example/sctr-report-visual-*.pdf:
// cabecera índigo con logo, portada con tarjetas y barra de resultado, sección 1 "Casos PASS",
// sección 2 "Casos NO PASS" y tarjetas por caso con evidencia cronológica.

const STATUS_LABELS = {
  passed: 'Aprobado',
  failed: 'Fallido',
  timedOut: 'Tiempo agotado',
  skipped: 'Omitido',
  interrupted: 'Interrumpido',
};

const STATUS_CODES = {
  passed: 'PASS_FUNCIONAL',
  failed: 'FALLO_FUNCIONAL',
  timedOut: 'TIMEOUT',
  skipped: 'NO_EJECUTADO',
  interrupted: 'INTERRUMPIDO',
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

function formatDuration(milliseconds) {
  const ms = Number(milliseconds) || 0;
  if (ms < 1000) return `${ms} ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)} s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${(seconds - minutes * 60).toFixed(1)}s`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'America/Lima' });
}

// Proceso = feature (describe) del escenario; con JSON antiguos se deduce de titlePath.
function processOf(test) {
  if (test.suite) return test.suite;
  const parts = String(test.titlePath || '').split(' › ').filter(Boolean);
  return parts.length >= 2 ? parts[parts.length - 2] : 'General';
}

// "Evidencia 03 - Validación negocio" → "Validación negocio"
function stepOf(attachment) {
  const name = String(attachment.name || '');
  const match = name.match(/^Evidencia\s+\d+\s*[-–:]\s*(.+)$/i);
  return (match ? match[1] : name) || 'Paso no identificado';
}

function images(test) {
  return (test.attachments || []).filter((item) => item.contentType?.startsWith('image/'));
}

function whyText(test) {
  const shots = images(test);
  const lastStep = shots.length ? stepOf(shots[shots.length - 1]) : null;
  if (test.verdict && test.status === 'passed') {
    return `El framework registró el veredicto «${test.verdict}». Compáralo con el resultado esperado y las capturas.`;
  }
  if (test.verdict && test.status === 'skipped') return 'La fila se omitió en esta corrida (ver el motivo en las notas).';
  if (test.status === 'passed') {
    return 'Pasó porque todos los pasos del escenario se completaron y las verificaciones esperadas se cumplieron.';
  }
  const where = lastStep ? `en el paso «${lastStep}»` : 'en un paso no identificado';
  if (test.status === 'timedOut') return `El escenario superó el tiempo máximo permitido ${where}; el caso no puede considerarse PASS.`;
  if (test.status === 'skipped') return 'El escenario no se ejecutó en esta corrida.';
  if (test.status === 'interrupted') return `La ejecución se interrumpió ${where}; el caso no puede considerarse PASS.`;
  return `El sistema no confirmó el resultado esperado ${where}; el caso no puede considerarse PASS.`;
}

function renderEvidence(test) {
  const shots = images(test);
  if (!shots.length) return '<p class="no-ids">El caso no adjuntó capturas de pantalla.</p>';
  const cards = shots.map((item, index) => {
    const picture = item.dataUrl
      ? `<img src="${item.dataUrl}" alt="${escapeHtml(item.name)}">`
      : `<p class="evidence-missing">No se pudo cargar ${escapeHtml(item.name)}.</p>`;
    return `
        <figure class="shot">
          <div class="shot-meta">
            <b>${escapeHtml(test.caseId || '')}</b>
            <span>${escapeHtml(processOf(test))}</span>
            <span>Fase/paso: ${escapeHtml(stepOf(item))}</span>
            <span>Origen: Evidencia de esta corrida</span>
            <span>Inicio del caso: ${escapeHtml(formatDate(test.startedAt))}</span>
          </div>
          <div class="shot-img">${picture}</div>
          <figcaption>Captura ${index + 1}</figcaption>
        </figure>`;
  });
  // Filas de 2 capturas; el encabezado viaja pegado a la primera fila para no quedar solo al final de una página.
  const rows = [];
  for (let i = 0; i < cards.length; i += 2) rows.push(`<div class="shots">${cards.slice(i, i + 2).join('')}</div>`);
  const head = `<div class="evidence-head"><strong>Evidencia cronológica</strong><span>${shots.length} captura(s)</span></div>`;
  return `<div class="ev-first">${head}${rows[0]}</div>${rows.slice(1).join('')}`;
}

function renderCase(test) {
  const passed = test.status === 'passed';
  const notes = (test.annotations || [])
    .filter((annotation) => annotation.description)
    .map((annotation) => `<p class="note">${escapeHtml(annotation.description)}</p>`)
    .join('');
  const shots = images(test);
  const lastStep = shots.length ? stepOf(shots[shots.length - 1]) : 'No determinado';
  const code = test.verdict ? String(test.verdict).toUpperCase().replace(/\s+/g, '_') : (STATUS_CODES[test.status] || String(test.status || '').toUpperCase());
  const retries = Math.max(0, (test.attempts || 1) - 1);

  const info = passed ? `
      <div class="grid2">
        <div class="tile"><span>Proceso</span><b>${escapeHtml(processOf(test))}</b></div>
        ${test.usuario ? `<div class="tile"><span>Usuario</span><b>${escapeHtml(test.usuario)}</b></div>` : ''}
        <div class="tile"><span>Duración</span><b>${escapeHtml(formatDuration(test.durationMs))}</b></div>
        <div class="tile wide"><span>Fuente / archivo</span><b>${escapeHtml(test.file)}:${escapeHtml(test.line)}${test.excelRow ? ` · Excel fila ${escapeHtml(test.excelRow)}` : ''}</b></div>
        ${test.numeroCotizacion ? `<div class="tile wide"><span>N° Cotización</span><b>${escapeHtml(test.numeroCotizacion)}</b></div>` : ''}
      </div>
      <div class="why pass"><h4>Por qué pasó</h4><p>${escapeHtml(whyText(test))}</p></div>`
    : `
      <div class="grid2">
        <div class="tile"><span>Proceso</span><b>${escapeHtml(processOf(test))}</b></div>
        ${test.usuario ? `<div class="tile"><span>Usuario</span><b>${escapeHtml(test.usuario)}</b></div>` : ''}
        <div class="tile"><span>Fuente / archivo</span><b>${escapeHtml(test.file)}:${escapeHtml(test.line)}</b></div>
        <div class="tile"><span>Reintentos</span><b>${retries}</b></div>
        <div class="tile"><span>Proyecto Playwright</span><b>${escapeHtml(test.project)}</b></div>
        <div class="tile"><span>Por qué no pasó</span><p>${escapeHtml(whyText(test))}</p></div>
        <div class="tile"><span>Estado Playwright</span><p>${escapeHtml(STATUS_LABELS[test.status] || test.status)} (${escapeHtml(test.status)}) — ${escapeHtml(formatDuration(test.durationMs))}</p></div>
        <div class="tile"><span>Última fase</span><p>${escapeHtml(lastStep)}</p></div>
        <div class="tile"><span>Capturas</span><p>${shots.length}</p></div>
        ${test.numeroCotizacion ? `<div class="tile"><span>N° Cotización</span><b>${escapeHtml(test.numeroCotizacion)}</b></div>` : ''}
      </div>`;

  return `
    <article class="case ${passed ? 'ok' : 'ko'}">
      <div class="case-top">
        <span class="case-id">${escapeHtml(test.caseId || '—')}</span>
        <span class="badge ${passed ? 'ok' : 'ko'}">${escapeHtml(code)}</span>
      </div>
      <div class="case-title"><h3>${escapeHtml(test.title)}</h3><span class="dur">${escapeHtml(formatDuration(test.durationMs))}</span></div>
      ${info}
      ${notes}
      ${renderEvidence(test)}
    </article>`;
}

function renderGroups(tests, emptyText) {
  if (!tests.length) return `<p class="empty">${escapeHtml(emptyText)}</p>`;
  const groups = new Map();
  for (const test of tests) {
    const key = processOf(test);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(test);
  }
  return [...groups.entries()].map(([name, list]) => `
    <h2 class="group">${escapeHtml(name)} <small>(${list.length})</small></h2>
    ${list.map(renderCase).join('')}`).join('');
}

function renderHtml(summary, logoDataUrl = '') {
  const allTests = summary.tests || [];
  // La tarjeta GENERAL (sesiones/evidencias de la corrida) se muestra, pero no cuenta como caso.
  const tests = allTests.filter((test) => test.caseId !== 'GENERAL');
  const counts = tests.reduce((acc, test) => ({ ...acc, [test.status]: (acc[test.status] || 0) + 1 }), {});
  const passedTests = allTests.filter((test) => test.status === 'passed');
  const otherTests = allTests.filter((test) => test.status !== 'passed');
  const total = tests.length;
  const executed = tests.filter((test) => test.status !== 'skipped').length;
  const failed = (counts.failed || 0) + (counts.timedOut || 0) + (counts.interrupted || 0);
  const passed = counts.passed || 0;
  const skipped = counts.skipped || 0;
  const passPct = total ? (passed / total) * 100 : 0;
  const failPct = total ? (failed / total) * 100 : 0;
  const totalDuration = tests.reduce((sum, test) => sum + (test.durationMs || 0), 0);
  const processes = [...new Set(tests.map(processOf))];

  const tiles = [
    ['Casos totales', total],
    ['Ejecutados', executed],
    ['Aprobado', passed],
    ['Fallido', failed],
    ['Omitido', skipped],
    ['Duración', formatDuration(totalDuration)],
  ].map(([label, value]) => `<div class="tile"><span>${label}</span><strong>${value}</strong></div>`).join('');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(summary.projectName)} - Reporte funcional</title>
  <style>
    :root { --ink:#1e1b4b; --muted:#6b7280; --violet:#5b3fa0; --orange:#F37021; --green:#1f8a4c; --red:#c0392b; --tile:#f3f4fa; --line:#e5e7f0; }
    @page { size: A4 portrait; margin: 10mm 0 14mm; }
    @page :first { margin-top: 0; }
    * { box-sizing: border-box; }
    html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; font-family: 'Segoe UI', Arial, Helvetica, sans-serif; color: var(--ink); background: #f5f6fb; font-size: 13px; }
    .top { padding: 22px 36px; color: #fff; background: linear-gradient(90deg, #21145f, #372575); }
    .top-in { max-width: 1100px; margin: 0 auto; display: flex; align-items: center; gap: 22px; }
    .top-in img { width: 76px; height: 76px; padding: 8px; object-fit: contain; background: #fff; border-radius: 14px; flex: 0 0 auto; }
    .top h1 { margin: 0 0 6px; font-size: 24px; }
    .top p { margin: 2px 0; font-size: 11px; color: #d9d6f2; }
    main { max-width: 1100px; margin: 0 auto; padding: 18px 36px 30px; }
    .panel { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 18px 20px; }
    .eyebrow { color: var(--orange); font-size: 10px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    .cover-head { display: flex; align-items: center; gap: 16px; }
    .cover-head h2 { margin: 0; font-size: 19px; flex: 1; }
    .pill { padding: 4px 12px; font-size: 11px; font-weight: 700; color: var(--violet); background: #ece9fb; border-radius: 999px; }
    .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0; }
    .tile { padding: 10px 12px; background: var(--tile); border-radius: 8px; }
    .tile span { display: block; color: var(--muted); font-size: 10px; }
    .tile strong { display: block; margin-top: 4px; font-size: 20px; }
    .tile b { display: block; margin-top: 3px; font-size: 12px; overflow-wrap: anywhere; }
    .tile p { margin: 3px 0 0; font-size: 12px; overflow-wrap: anywhere; }
    .result { padding: 14px 16px; background: #f8f9fe; border: 1px solid var(--line); border-radius: 10px; }
    .result-line { display: flex; justify-content: space-between; align-items: baseline; margin: 5px 0 10px; font-size: 14px; font-weight: 700; }
    .result-line span { color: var(--muted); font-weight: 400; font-size: 12px; }
    .bar { display: flex; height: 22px; overflow: hidden; border-radius: 999px; background: #e5e7f0; }
    .bar i { display: block; height: 100%; }
    .bar .p { background: var(--green); } .bar .f { background: var(--red); }
    .legend { margin-top: 8px; font-size: 10px; color: var(--muted); }
    .legend i { display: inline-block; width: 8px; height: 8px; margin: 0 4px 0 12px; border-radius: 50%; }
    .legend i:first-child { margin-left: 0; }
    .section-title { display: flex; align-items: flex-end; justify-content: space-between; margin: 30px 0 14px; padding-bottom: 6px; border-bottom: 2px solid var(--ink); break-after: avoid; }
    .section-title h1 { margin: 2px 0 0; font-size: 22px; }
    .section-title span.count { color: var(--muted); font-size: 11px; }
    h2.group { margin: 22px 0 10px; font-size: 15px; color: var(--violet); break-after: avoid; }
    h2.group small { font-size: 11px; }
    .case { margin: 0 0 16px; padding: 14px 16px; background: #fff; border: 1px solid var(--line); border-left: 5px solid var(--green); border-radius: 12px; }
    .case.ko { border-left-color: var(--red); background: #fffafa; }
    .case-top { display: flex; justify-content: space-between; align-items: center; }
    .case-id { color: #4b4f7a; font-size: 11px; font-weight: 800; }
    .badge { padding: 3px 10px; font-size: 10px; font-weight: 800; border-radius: 999px; }
    .badge.ok { color: #14663a; background: #dcf3e5; } .badge.ko { color: var(--red); background: #fbe3df; }
    .case-title { display: flex; justify-content: space-between; gap: 14px; margin: 6px 0 12px; }
    .case-title h3 { margin: 0; font-size: 16px; line-height: 1.3; }
    .dur { color: var(--muted); font-size: 11px; white-space: nowrap; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .grid2 .wide { grid-column: 1 / -1; }
    .why { margin: 10px 0; padding: 10px 14px; border-radius: 8px; }
    .why.pass { background: #e8f6ee; border: 1px solid #bfe6cf; }
    .why h4 { margin: 0 0 4px; color: #14663a; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; }
    .why p { margin: 0; }
    .note { margin: 8px 0; padding: 8px 12px; background: #fff7e6; border: 1px solid #f6dfb0; border-radius: 8px; font-size: 12px; }
    .no-ids, .empty { margin: 8px 0; color: var(--muted); font-size: 12px; }
    .evidence-head { display: flex; justify-content: space-between; margin: 12px 0 8px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 11px; }
    .evidence-head span { color: var(--muted); }
    .ev-first, .shots { break-inside: avoid; }
    .shots { margin-bottom: 10px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .shot { margin: 0; overflow: hidden; background: #fff; border: 1px solid var(--line); border-radius: 8px; break-inside: avoid; }
    .shot-meta { padding: 8px 10px; background: #eef0fb; font-size: 9.5px; line-height: 1.5; }
    .shot-meta b, .shot-meta span { display: block; }
    .shot-img { padding: 8px; }
    .shot-img img { display: block; width: 100%; max-height: 120mm; object-fit: contain; object-position: top; }
    .shot figcaption { padding: 6px 10px; color: var(--violet); font-size: 10px; border-top: 1px solid var(--line); }
    .evidence-missing { color: var(--red); font-size: 11px; }
    footer { margin-top: 26px; padding-top: 10px; color: var(--muted); font-size: 10px; border-top: 1px solid var(--line); }
    @media (max-width: 760px) { .tiles { grid-template-columns: repeat(2, 1fr); } .shots, .grid2 { grid-template-columns: 1fr; } .top-in { flex-direction: column; align-items: flex-start; } }
    @media print {
      body { background: #fff; font-size: 11px; }
      .top { padding: 16px 12mm; } main { padding: 10px 12mm 0; max-width: none; }
      .case-top, .case-title, .grid2, .why { break-inside: avoid; }
      .shot-img { padding: 5px 8px; }
      .shot-img img { max-height: 62mm; }
      .shot-meta { padding: 5px 8px; font-size: 8px; line-height: 1.3; }
      .shot figcaption { padding: 3px 8px; font-size: 9px; }
      .shots { gap: 8px; margin-bottom: 8px; }
    }
  </style>
</head>
<body>
  <div class="top"><div class="top-in">
    ${logoDataUrl ? `<img src="${logoDataUrl}" alt="Protecta Security — Compañía de Seguros">` : ''}
    <div>
      <h1>${escapeHtml(summary.projectName)} - Reporte funcional</h1>
      <p>Generado: ${escapeHtml(formatDate(summary.generatedAt))} · Proceso: ${escapeHtml(processes.join(' / ') || '—')} · Ambiente: ${escapeHtml(summary.environment || 'No especificado')}</p>
      <p>El detalle técnico completo permanece en el JSON de resultados; el PDF/HTML prioriza casos y evidencia funcional.</p>
    </div>
  </div></div>
  <main>
    <div class="panel">
      <div class="cover-head">
        <div><div class="eyebrow">Portada / Resumen</div><h2>Reporte funcional ${escapeHtml(summary.projectName)}</h2></div>
        <span class="pill">${escapeHtml(processes.length === 1 ? processes[0] : `${processes.length} procesos`)}</span>
      </div>
      <div class="tiles">${tiles}</div>
      <div class="result">
        <div class="eyebrow">Resultado funcional</div>
        <div class="result-line">${passed} de ${total} casos pasaron <span>Casos totales <b>${total}</b></span></div>
        <div class="bar"><i class="p" style="width:${passPct.toFixed(2)}%"></i><i class="f" style="width:${failPct.toFixed(2)}%"></i></div>
        <div class="legend"><i style="background:var(--green)"></i>Pasaron <b>${passed}</b><i style="background:var(--red)"></i>Fallaron <b>${failed}</b>${skipped ? `<i style="background:#9ca3af"></i>Omitidos <b>${skipped}</b>` : ''}</div>
      </div>
    </div>

    <div class="section-title"><div><div class="eyebrow">Sección 1</div><h1>CASOS PASS</h1></div><span class="count">${passedTests.filter((test) => test.caseId !== 'GENERAL').length} caso(s) aprobados</span></div>
    ${renderGroups(passedTests, 'No hay casos PASS_FUNCIONAL en esta corrida.')}

    <div class="section-title"><div><div class="eyebrow">Sección 2</div><h1>CASOS NO PASS</h1></div><span class="count">${otherTests.filter((test) => test.caseId !== 'GENERAL').length} caso(s) con resultado no satisfactorio u omitidos</span></div>
    ${renderGroups(otherTests, 'No hay casos no-PASS en esta corrida.')}

    <footer>Las capturas se muestran optimizadas por el navegador; videos, traces y logs completos permanecen como referencias externas. Generado automáticamente por pdf-report-kit.</footer>
  </main>
</body>
</html>`;
}

module.exports = { renderHtml, STATUS_LABELS };
