# pdf-report-kit

Reporter oficial de Playwright para generar automáticamente un resumen HTML, un PDF y el JSON de resultados de cada ejecución.

## Cómo recibe los resultados

`reporter.cjs` implementa la interfaz de reporters de Playwright. Recibe `onBegin`, `onTestEnd` y `onEnd`; consolida estado, duración, reintentos, ubicación y adjuntos de cada caso. No serializa errores ni valores de entrada como texto; las capturas sí contienen la interfaz visible, por lo que no deben mostrar contraseñas ni tokens.

Al terminar cada ejecución escribe en el `outputDir` configurado:

- `playwright-results.json`
- `playwright-report.html`
- `playwright-report.pdf`

Las capturas de imagen adjuntas a cada `TestResult` se copian a `reports/evidence/`; el HTML y el PDF las incrustan bajo **Evidencias capturadas**, asociadas a su escenario. El JSON conserva nombre, tipo MIME y ruta relativa para regenerar ambos formatos desde el mismo directorio.

Para escenarios fallidos, una fixture WEB automática de teardown adjunta la captura del estado final incluso si el timeout impide ejecutar los hooks BDD.

El PDF `example/sctr-report-visual-20261102.pdf` queda como referencia visual del proyecto. La plantilla incluye el logo `logo/logo.png` en la cabecera y usa azul marino Protecta `#002B5C` para encabezados, tablas y títulos; naranja `#F37021` para acentos y separadores. Las capturas se renderizan en ambos formatos desde el HTML corporativo.

La versión de Playwright instalada para el kit es `1.62.1`. El PDF se renderiza con la API `page.pdf()` de Chromium en modo headless, sin una dependencia de PDF adicional.

## Configuración en un proyecto

En `Automation/<tipo>/<proyecto>/config/playwright.config.ts`, añade el reporter:

```ts
const reportKit = resolve(__dirname, '../../../../pdf-report-kit/reporter.cjs');

reporter: [
  ['list'],
  [reportKit, {
    projectName: '<proyecto>',
    projectType: '<web|apis>',
    outputDir: resolve(projectRoot, 'reports'),
  }],
]
```

Cada proyecto define su propia carpeta `reports/`. `Automation/.gitignore` excluye esas salidas generadas.

## Reportes acumulados por CDP

El kit ordena `summary.tests` numéricamente por `caseId` (por ejemplo, CP-008 antes de CP-017) antes de generar el JSON, HTML y PDF. Los colores del HTML/PDF son azul marino Protecta `#002B5C` y naranja `#F37021`.

SCTR añade `config/report-append-reporter.cjs`, que mantiene `Automation/web/sctr/reports/historial-ejecucion.json` indexado por CDP y genera los tres artefactos oficiales desde ese acumulado. Cuando todavía no existe historial, importa el `playwright-results.json` legado para preservar resultados y capturas anteriores. Una reejecución reemplaza solo el CP reejecutado y sus evidencias; los demás se mantienen.

El ciclo se conserva por defecto. Para iniciar uno nuevo, y solo cuando se requiera, ejecuta la siguiente corrida con `RESET_REPORT=true`. El reporte empieza con los casos de esa corrida; los archivos de evidencia antiguos quedan en disco, fuera del nuevo índice.

```powershell
$env:RESET_REPORT = 'true'
npx playwright test --config web/sctr/config/playwright.config.ts --grep '@CP-017'
Remove-Item Env:RESET_REPORT
```

No uses `RESET_REPORT` en corridas normales. `SCTR_REPORT_NO_MERGE=1` se reserva para exploraciones que no deben alterar el reporte oficial.

## Ejecución

Desde `Automation/`, genera y ejecuta con la configuración del proyecto; el reporter produce HTML y PDF sin un paso posterior:

```powershell
npx bddgen --config web/sctr/config/playwright.config.ts
npx playwright test --config web/sctr/config/playwright.config.ts
```

También se puede regenerar un reporte desde el JSON existente:

```powershell
cd ../pdf-report-kit
npm run generate -- --input ../Automation/web/sctr/reports/playwright-results.json --output ../Automation/web/sctr/reports
```

## Dependencias

El único runtime dependency es `playwright`. Instálalo desde esta carpeta con `npm install` si no está presente; no se requiere una biblioteca PDF separada.
