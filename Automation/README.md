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

## SCTR General: cotización y emisión
Usa el Excel `testcases/SCTR-General.xlsx` (otra ruta: variable `SCTR_GENERAL_XLSX`). **Crea cotizaciones y pólizas reales** en QA.
```bash
cd Automation
npm run test:sctr-general                    # hoja Cotización
npm run test:sctr-general:todos              # Cotización, reejecutando las filas que ya tienen número (sobrescribe)
npm run test:sctr-general:emision            # hoja Emisión (usa los Nro Cotizacion copiados desde Cotización)
npm run test:sctr-general:completo           # Cotización y luego Emisión
```
### Traspaso automático de números (según la hoja Grilla)
- **Al terminar Cotización** (aunque la corrida se corte a mitad), las cotizaciones que aún no están en Emisión pasan a la hoja Emisión según su color: cada una va a la siguiente fila de Emisión de su mismo color (Salud verde, Pensión amarillo, Mixta azul) que esté vacía o tenga un número de un ciclo anterior. En esas filas se borran las pólizas para que la emisión las vuelva a emitir. Las naranjas (no aprobadas) no se copian; las que sobran quedan de reserva en Cotización.
- **Al terminar Emisión**, las pólizas pasan a Inclusión, Exclusión, Neteo y Renovación: cada caso recibe la póliza de Emisión de su mismo tipo, tipo de renovación y facturación (según el nombre del caso). Las validaciones usan las pólizas amarillas y Renovación usa además las grises. De una póliza mixta se usa solo el número de Salud.
- Antes de sobrescribir se guarda un respaldo en `reports/respaldos/` (no se versiona). Si el Excel estaba abierto, el traspaso no se hace: ciérralo y ejecútalo a mano:
```bash
npm run sctr:asignar                         # los dos traspasos: Cotización → Emisión y Emisión → procesos
npm run sctr:asignar-cotizaciones            # solo Cotización → Emisión
npm run sctr:asignar-polizas                 # solo Emisión → Inclusión/Exclusión/Neteo/Renovación
```

Filtros (variables de entorno): `SCTR_GENERAL_NROS="CP-050,CP-080"` (solo esas filas), `SCTR_GENERAL_USUARIO="Comercial EPS"`, `SCTR_GENERAL_REEJECUTAR=1`, `SCTR_EMISION_REEJECUTAR=1` (emite filas que ya tienen póliza), `SCTR_EMISION_TRAMA=<ruta>` (por defecto `tests/resources/upload/TRAMA 1.xlsx`).

## SCTR: Inclusión, Exclusión, Neteo y Renovación
Scripts en `explora/` (configuración propia `explora/explora.config.ts`: 1 worker, navegador visible). Toman los casos y pólizas de la pestaña de cada proceso en `testcases/SCTR-General.xlsx` (la emisión las copia ahí) y entran con el usuario **Comercial** (`SCTR_USER_COMERCIAL` / `SCTR_PASS_COMERCIAL`).

| Proceso | Casos funcionales (procesan de verdad) | Validaciones (no pulsan PROCESAR) | Trama |
|---|---|---|---|
| Inclusión | `npm run sctr:inclusion` (INC-001..024) | `npm run sctr:inclusion:validaciones` (INC-025..031) | `TRAMA 3 - Incluir.xlsx` |
| Exclusión | `npm run sctr:exclusion` (EXC-001..024) | `npm run sctr:exclusion:validaciones` (EXC-025..031) | `TRAMA 1 - Excluir.xlsx` |
| Neteo | `npm run sctr:neteo` (NET-001..024) | `npm run sctr:neteo:validaciones` (NET-025..031) | `TRAMA 1- Neteo.xlsx` |
| Renovación | `npm run sctr:renovacion` (REN-004..039) | `npm run sctr:renovacion:validaciones` (REN-001..003, REN-040) | `TRAMA 1.xlsx` |

Todos los procesos en orden (Inclusión → Exclusión → Neteo → Renovación, cada uno con sus validaciones; si uno falla sigue con el siguiente):
```bash
npm run sctr:procesos
npm run sctr:validaciones                    # solo las validaciones de los 4 procesos
```
**Consola**: en Cotización, Emisión y en los 4 procesos sale una línea por caso con su duración, pintada según el resultado: **verde PASS** (emitió o procesó), **rojo FAIL** (falló) y **amarillo VALIDACIÓN** (casos de validación o filas de Emisión con "Genera Emision" NO). Al final sale el conteo y el **tiempo total** de la ejecución. Para ver además el paso a paso (avisos de la app, reintentos, recargas) usa `SCTR_DETALLE=1` (PowerShell: `$env:SCTR_DETALLE="1"`; bash: `SCTR_DETALLE=1 npm run …`). El detalle completo queda igual en `reports/procesos/` y en el reporte.

**Reanudar**: al reejecutar un proceso en lote solo corren los casos pendientes o fallidos; los que ya tienen Éxito para la misma póliza en `reports/procesos/<proceso>-lote/resultados.json` se omiten (si la póliza cambió por una nueva emisión, el caso sí corre). Para repetir todos: `SCTR_REEJECUTAR=1` (PowerShell: `$env:SCTR_REEJECUTAR="1"`).

**Reporte con capturas**: cada proceso tiene un único reporte HTML/PDF con todos sus casos (los "Generar …" y las validaciones), una fila por caso con su resultado (constancia o error) y sus capturas: `reports/procesos/<proceso>-reporte/playwright-report.html` y `.pdf`. Se genera solo al terminar `sctr:<proceso>` o `sctr:<proceso>:validaciones` (también si la ejecución se corta), a partir de los `resultados.json` y capturas guardados. Para regenerarlo sin ejecutar nada en la aplicación: `npm run sctr:reporte:inclusion` (o `:exclusion`, `:neteo`, `:renovacion`).

Solo algunos casos, con la variable `CASOS`:
```powershell
# PowerShell (Windows)
$env:CASOS="INC-001,INC-022"; npm run sctr:inclusion
Remove-Item Env:CASOS                        # quitarla después: si no, sigue filtrando en esa consola
```
```bash
# Git Bash / Mac / Linux
CASOS="INC-001,INC-022" npm run sctr:inclusion
```
- **Los casos funcionales hacen transacciones reales**: repetirlos genera otra inclusión, exclusión, neteo o renovación sobre la misma póliza (la renovación renueva el periodo siguiente). Las validaciones se pueden repetir sin efecto.
- Pago: **Crédito** cuando lo pide (Inclusión y Renovación). Renovación responde **No** a "¿Desea generar renovación con modificación de datos?" y elige la oficina de producción **LIMA** (otra: variable `OFICINA`).
- Reglas automáticas: si la página se queda cargando más de 60 s se actualiza; "Hubo un error con el servidor" o pantalla parada tras Generar → se pulsa PROCESAR de nuevo (máx. 3); "Código de proceso ya fue ejecutado" = la transacción ya se hizo (Éxito sin número de constancia); "movimientos pendientes de concluir" o trama con errores → se guarda el error y sigue con el siguiente caso.
- Resultados: en consola y en `reports/procesos/<proceso>-lote|validaciones/` (`resultados.json`, capturas y archivo de errores descargado). Las constancias **no** se escriben solas en el Excel.
- Tramas con datos errados para las validaciones: `TRAMA 3 - Errada.xlsx`, `TRAMA 1 - Excluir Errada.xlsx`, `TRAMA 1- Neteo Errada.xlsx` (en `tests/resources/upload/`).

## SCTR: Anulación (⚠ definitiva)
Hoja `Anulación` de `testcases/SCTR-General.xlsx` (AN-001…AN-008). Las pólizas las eliges tú en el Excel; `sctr:asignar` **no** las toca.
```bash
npm run sctr:anulacion                                  # ANULA DE VERDAD AN-001…AN-006 y valida AN-007 y AN-008 (no se pueden deshacer)
CASOS=AN-001,AN-003 npm run sctr:anulacion              # solo esos casos (PowerShell: $env:CASOS="AN-001,AN-003"; npm run sctr:anulacion)
SCTR_ANULACION_SIMULAR=1 npm run sctr:anulacion         # prueba sin anular: completa el formulario y pulsa CANCELAR (PowerShell: $env:SCTR_ANULACION_SIMULAR="1")
npm run sctr:reporte:anulacion                          # regenera el reporte sin ejecutar nada
```
- Funcionales (AN-001…AN-006): tipo **TOTAL** o **PRORRATA** según el nombre del caso, motivo **"Anulación por error"**, PROCESAR. Al anular con éxito la póliza se **borra de la hoja** (respaldo en `reports/respaldos/`) y el caso no se repite.
- Validaciones (AN-007 días que superan el límite, AN-008 perfil externo con `SCTR_USER_EXTERNO`): buscan la póliza, pulsan ANULAR y comprueban el mensaje (“supera los N días / las 48 horas permitidas…”). **Nunca pulsan PROCESAR** y su póliza **no se borra** (Grilla: "No se borra, se reutiliza").
- Antes de pulsar PROCESAR se comprueba que el formulario muestre la póliza del caso.
- Correr **después** de Inclusión, Exclusión, Neteo y Renovación: una póliza anulada ya no sirve para esos procesos.
- Si la app responde "movimientos pendientes" o "factura en proceso de envío a SUNAT", el caso falla con ese mensaje y no se anula (hay que concluir el movimiento o esperar y repetir).

## Ejecutar desde otra PC
1. **Instalar**: [Node.js LTS](https://nodejs.org/es/download) (20 o superior; se probó con 26) y [Git](https://git-scm.com/downloads). Verifica con `node --version` y `npm --version`.
2. **Traer el proyecto** completo (clonar el repositorio o copiar la carpeta). Deben estar:
   - `Automation/` con `explora/` (scripts) y `tests/resources/upload/` (las tramas).
   - `testcases/SCTR-General.xlsx` (Excel de casos; cotización y emisión lo leen y escriben).
   - `pdf-report-kit/` (reporter de `playwright.config.ts`, para cotización y emisión).
   Si `explora/` y las tramas aún no están en el repositorio, súbelos (commit) o cópialos a mano.
3. **Instalar dependencias y navegador** (dentro de `Automation/`):
   ```bash
   cd Automation
   npm install
   npx playwright install chromium
   ```
4. **Credenciales**: copia `.env.example` como `.env.qa` y completa `BASE_URL` (URL de la plataforma en QA), `SCTR_USER_COMERCIAL` / `SCTR_PASS_COMERCIAL` y los demás usuarios que uses. `.env.qa` no se versiona: pásalo por un canal seguro, nunca por chat ni correo sin cifrar.
5. **Red**: la PC debe llegar a la plataforma de QA (VPN de la empresa si hace falta). Prueba abriendo `BASE_URL` en el navegador.
6. **Verificar** sin ejecutar nada:
   ```bash
   npx tsc --noEmit                                           # sin errores
   npx playwright test -c explora/explora.config.ts --list   # debe listar 10 tests
   ```
7. **Ejecutar** primero algo que no procese, por ejemplo `npm run sctr:renovacion:validaciones`.

Notas: los comandos se ejecutan siempre desde `Automation/`. En Windows funcionan en PowerShell y en Git Bash (cambia solo la forma de poner variables, ver arriba). El navegador se abre visible a propósito: no lo cierres ni lo uses mientras corre.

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
