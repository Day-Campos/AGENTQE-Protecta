# Automation (AIQE)

Framework de automatización **Playwright + TypeScript + BDD (playwright-bdd) + POM**, basado en Proyecto-POM y organizado **por flujos de negocio**. La trazabilidad con las HU se lleva con **tags**. Lo llenan los agentes `qa-automation` y `qa-healer` (convenciones en `../context/automation.md`).

## Estructura
```
tests/
├── features/<flujo>/*.feature      Escenarios Gherkin por funcionalidad (no por HU)
├── steps/<flujo>.steps.ts          Steps reutilizables; llaman a flows o pages
├── flows/<flujo>.flow.ts           Acciones de negocio que combinan varias páginas
├── pages/<pantalla>.page.ts        Page Objects (extienden BasePage); pages/common = compartidos
├── api/clients · api/types         Clientes de API (extienden BaseClient) y tipos
├── fixtures/fixture.ts             Registro de pages, flows y clientes
├── support/                        environment, evidencia por paso, proveedores CSV/BD,
│                                   mocks/servicios-externos.stub.ts (stub de Scopus/IA/Excel), data/xlsx.reader.ts
└── resources/                      Archivos y data de prueba
.features-gen/                      GENERADO por bddgen (no editar, no versionar)
```

## Tags
- En la línea `Feature`: `@<flujo> @web` o `@<flujo> @api` (los heredan todos los escenarios).
- En cada escenario: `@<HU> @TC-<HU>-NNN` y `@smoke` / `@regresion`.
- Web: `features/<flujo>/<funcionalidad>.feature` · API: `features/<flujo>/<funcionalidad>.api.feature`.

## Uso
Todos los comandos se ejecutan en la terminal **dentro de `Automation/`**:
```bash
cd Automation                       # desde la raíz del proyecto AGENTQE
npm install && npx playwright install
cp .env.example .env.dev            # completar valores (no se versiona)
npm test                            # todo
HU=APQ-2 npm run test:hu            # una HU
FLUJO=autenticacion npm run test:flujo
npm run test:web | test:api | test:smoke | test:regresion
ENV=qa npm test                     # otro ambiente
npm run test:reporte                # limpia, ejecuta y genera reporte Cucumber
```

## Cotización SCTR (SCTR-1)
Corre contra el ambiente de calidad y **crea cotizaciones reales** (quedan como data de prueba, Q44). Variables en `.env.qa`: `BASE_URL`, `SCTR_USER`, `SCTR_PASS` (opcional `SCTR_TIMEOUT_MS`, por defecto 60000). `DB_PATH` es opcional.
```bash
cd Automation
ENV=qa npm run test:sctr                                          # casos activos de SCTR-1 (excluye @inactivo): solo chromium, 1 worker, 0 reintentos
ENV=qa npx bddgen --tags "@TC-SCTR-1-014" && ENV=qa npx playwright test --project=chromium --workers=1   # un caso
```
- Cada escenario genera su Excel con la estructura de `docs/SCTR-General.xlsx` (hoja `Cotización`, encabezado en la fila 4) en `test-results/` y lo adjunta al reporte junto con el reporte de ejecución (JSON), las evidencias por hito y la captura del punto de fallo.
- Los números creados se acumulan en `reports/sctr/cotizaciones-creadas.csv` (no se versiona).

## Modo mock (sin URL de la app)
Lo usa `qa-automation` cuando aún no hay ambiente. El mock vive en `.mock/<ID>/` (no se versiona) y se borra cuando el QA confirma.
Ejecútalo en la **terminal** (no en el chat), **siempre desde la carpeta `Automation`**:
```bash
cd Automation                                           # desde la raíz del proyecto AGENTQE
HU=APQ-2 npm run test:mock                              # toda la HU (levanta el mock, ejecuta y lo apaga)
HU=APQ-2 TAGS="@TC-APQ-2-041" npm run test:mock         # un solo caso
HU=APQ-2 TAGS="@APQ-2 and @smoke" npm run test:mock     # solo smoke
```
Validar contra mock prueba el script y la presentación, **no** la app: los casos quedan "pendiente app real" en `testcases/<ID>/automation-impl.md` y `qa-healer` los confirma contra la URL real.

## Reportes
- Cucumber HTML: `npm run report:cucumber` → `reports/html-report/index.html` (o `npm run test:reporte` para limpiar, ejecutar y generar).
- Playwright HTML (traces para depurar): `npx playwright show-report`.
