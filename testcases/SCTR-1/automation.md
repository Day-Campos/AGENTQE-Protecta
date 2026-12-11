# Estrategia de automatización · SCTR-1

**Fecha:** 2026-12-10 · **Compuerta:** `python3 tools/history.py gate SCTR-1 --for publish` → `ready: true` (READY, sin bloqueos) · **Casos evaluados:** 22 activos de `testcases/SCTR-1/cases.json` (los que no tienen `"active": false`).
**Fuentes:** `testcases/SCTR-1/refinement.md` (rondas 3 a 7), `specs/SCTR-1/qa-strategy.md`, `specs/SCTR-1/design.md`, framework `Automation/` (config, pages, flows, steps, fixture, soporte) y la plantilla `docs/SCTR-General.xlsx`. No existen `api.yaml` ni `screens.md`.

> **Propuesta para el QA, no decisión.** Reemplaza la versión anterior (145 casos, con app simulada), que queda obsoleta. No modifica `cases.json`, no publica en Xray y no ejecuta nada contra el ambiente.

**Naturaleza de la HU.** SCTR-1 es en sí una automatización data-driven de la Cotización SCTR. Automatizar un caso significa crear un escenario BDD (`@cotizacion-sctr @web @SCTR-1 @TC-SCTR-1-NNN`) que ejecuta el flujo `cotizacion-sctr` con un Excel de prueba concreto contra la extranet de calidad (`https://plataformadigital.ecom.qas.protectasecuritycloud.pe/extranet/login`) y verifica el `then` en la UI y en el resultado por fila y global que registra el flujo.
- **Único nivel: UI/E2E en calidad.** La app simulada (`test:mock`) ya no es necesaria.
- **API:** no aplica. No hay `api.yaml`, la HU no expone ni consume servicios propios y ningún `then` se verifica más barato por API.
- **Unit:** QA no la automatiza. La lógica pura del framework (recorte, agregación del resultado global) queda a cargo de desarrollo y fuera del alcance activo.

**Fuera de alcance:** los **124 casos inactivos** (`"active": false`) no se automatizan ni se ejecutan. Son decisión del QA (refinamiento, rondas 3 a 7; riesgo aceptado en `qa-strategy.md` §2) y no se analizan aquí.

## 1. Resumen

| Decisión | Casos | % |
|---|---|---|
| Automatizar (UI/E2E, calidad) | 22 | 100 % |
| Manual ahora → automatizar luego | 0 | 0 % |
| Manual | 0 | 0 % |
| **Total activos** | **22** | 100 % |

| Nivel | Casos | % |
|---|---|---|
| UI/E2E (calidad) | 22 | 100 % |
| API / Integración mock / Unit | 0 | 0 % |

| Suite | Casos | Cotizaciones reales que crea cada corrida (1 navegador, sin reintentos) |
|---|---|---|
| Smoke (`@smoke`) | 3: 001, 002, 026 | 4 (001: 1, 002: 0, 026: 3) |
| Regresión mínima (`@regresion-min`, la de QA-15 con 014 en lugar de 022) | 6: 001, 002, 014, 020, 021, 026 | 7 |
| Regresión completa (`@regresion`) | 22 | **23** (21 casos de 1 fila sin contar 002, más 026 con 3 filas) |

| Ola de automatización | Casos | Prioridad |
|---|---|---|
| Ola 1 (base del flujo, smoke y un caso por producto) | 001, 002, 014, 020, 021, 026 | P1 |
| Ola 2 (reglas High: propuestas, cotizador, prima mínima) | 027, 043, 120, 121, 131, 132, 134, 135, 137 | P2 |
| Ola 3 (Medium: pairwise y prima mínima en Ambos) | 031, 032, 033, 034, 036, 138, 139 | P3 |

No se propone ningún caso manual: todos los `then` son verificables por máquina (número no nulo ni vacío, valores seleccionados, casilla marcada o no, campo vacío o no ingresado, Éxito/Fallo por fila y global) y todos entran en regresión. La única actividad manual que queda es la **observación de R23** (si la app completa Actividad a Realizar y Sub Actividades, P-1), que no es un caso: se revisa en las evidencias de la primera corrida.

## 2. Criterios y puntaje

Cada caso se puntúa de 0 a 2 en seis criterios (máximo 12): **Rep** repetibilidad/regresión, **Est** estabilidad (UI real aún no explorada, catálogos de calidad volátiles, R7), **Det** determinismo del `then`, **Dat** data (sintética y reutilizable; cada corrida crea cotizaciones reales que no se pueden limpiar, por eso los casos de creación puntúan 1), **Rie** riesgo/prioridad, **Cos** costo (1 = construye la base del flujo; 2 = solo agrega un Excel y steps reutilizados). Umbral: 8 o más → Automatizar.

## 3. Qué hay hoy en `Automation/` y qué falta (base de la estimación)

El framework existente está hecho para APQ-2 (estudiante, app mock). **No hay nada específico de SCTR**: ni feature, ni flow, ni pages de cotización.

| Pieza | Estado actual | Reutilizable para SCTR-1 | Trabajo para la ola 1 | Esfuerzo |
|---|---|---|---|---|
| `playwright.config.ts` | `fullyParallel: true`, proyectos **chromium y webkit**, `retries: 2` en CI | Base sí | Ejecutar `@SCTR-1` solo en chromium y en serie (`workers: 1`); con webkit activo cada corrida **duplica** las cotizaciones y los reintentos las triplican | S |
| `tests/support/environment.ts` | Exige `BASE_URL` y **`DB_PATH`** (obligatoria: si `.env.qa` no la tiene, la ejecución falla al cargar) | Sí, con ajuste | Volver `DB_PATH` opcional (o definirla en `.env.qa`) y añadir credenciales SCTR | S |
| `tests/pages/base.page.ts`, `tests/flows/base.flow.ts`, `tests/fixtures/fixture.ts` | Genéricos | Sí | Registrar las nuevas pages y el flow en el fixture | S |
| `tests/pages/login.page.ts` | APQ-2 (`#/login`, "Correo institucional", localizadores `TODO` del mock) | No | `SctrLoginPage` nueva para `/extranet/login`; localizadores reales con MCP Playwright | S |
| Pages de cotización (contratante, oficina y datos comerciales, datos de cotización con producto, Tipo de Tasa, tarifarios y Prima Mínima Propuesta, cotizador por categoría, pantalla final con número) | No existen | No | 4 a 6 pages nuevas sobre la UI real, con lectura de estado (seleccionado, marcado, vacío) para los `then` de P7 y de prima no marcada | **L** |
| Flow `cotizacion-sctr.flow.ts` | No existe | No | Login una vez → lectura del Excel → por fila: formulario, cálculo, número; registro de hitos en orden (para 001), resultado por fila y global (para 002 y "fila en Éxito") | M |
| `tests/support/data/xlsx.reader.ts` | Lector mínimo: **solo la primera hoja** (`sheet1.xml`), devuelve texto sin tratar | Parcial | Leer la hoja `Cotización` por nombre; encabezado en la fila 4 con categorías combinadas (N:O, P:Q, R:S = cantidad y planilla); datos desde la fila 5; recorte de espacios; normalizar números (la plantilla guarda el RUC como `2.0000000006E10` y la planilla como `1000.0`) | M |
| Archivos Excel de prueba | No existen (solo la plantilla `docs/SCTR-General.xlsx`, sin versionar) | No | 21 Excel versionados en `tests/resources/data/sctr-1/` (uno por caso; 026 con 3 filas). No hay librería para escribir xlsx: crearlos a mano desde la plantilla o añadir un generador | S a M |
| Evidencias (`evidence.hooks.ts`, `evidence.recorder.ts`) | Captura de página completa en cada paso, adjunta al reporte | Sí | Usarlas tal cual; añadir la captura del punto de fallo de 002 y adjuntar el número de cotización | S |
| Reporte (`generate-report.js`, cucumber HTML) | Existe | Sí | Añadir un registro de las cotizaciones creadas (caso, fecha, número) para trazabilidad en calidad | S |
| Steps y feature `tests/features/cotizacion-sctr/` | No existen | No | 1 feature con 22 escenarios; 6 a 8 steps parametrizados reutilizados por todos | S |

**Estimación de la ola 1** (base + 6 casos): **6 a 8 días-persona**, la mayor parte en las pages de la UI real (explorar, localizar, sincronizar desplegables de catálogos). **Olas 2 y 3:** con la base hecha, cada caso es casi solo un Excel nuevo más verificaciones ya existentes: **2 a 3 días** entre ambas, salvo que Tasa Flat o el juego 2 de tarifarios cambien el formulario (pregunta Q-3), que puede sumar 1 día.

## 4. Propuesta por caso

| ID | Título | Prioridad | Decisión | Nivel | Smoke / regresión | Puntaje (Rep·Est·Det·Dat·Rie·Cos) | Ola | Justificación |
|---|---|---|---|---|---|---|---|---|
| TC-SCTR-1-001 | Autenticación exitosa antes de leer el Excel | High | Automatizar | UI/E2E | Smoke + regresión mínima | 10 (2·2·2·1·2·1) | 1 | Puerta de entrada de todos los casos. Determinista si el flow registra los hitos en orden (login → Excel → fila) y cuenta los logins. Crea 1 cotización (procesa 1 fila). |
| TC-SCTR-1-002 | Credencial inválida: captura, no se lee el Excel, global Fallo | High | Automatizar | UI/E2E | Smoke + regresión mínima | 10 (2·2·1·2·2·1) | 1 | No crea cotizaciones. Verifica captura adjunta, 0 filas procesadas y global Fallo. Det = 1: el texto literal del mensaje no está definido; se valida que exista y se guarda. Riesgo de bloquear al usuario por intentos fallidos (Q-2). |
| TC-SCTR-1-014 | Ambos Productos con Excel válido por ruta local: se obtiene el número | High | Automatizar | UI/E2E | Regresión mínima | 9 (2·1·2·1·2·1) | 1 | Camino feliz completo y combinación pairwise Ambos × Tasa Categoria × juego 1. Es el caso que construye las pages de cotización. |
| TC-SCTR-1-020 | Selección de producto Salud | High | Automatizar | UI/E2E | Regresión mínima | 10 (2·1·2·1·2·2) | 1 | Un caso por producto (QA-15). Juego 2 de tarifarios. Verifica que no se marca Prima Mínima. |
| TC-SCTR-1-021 | Selección de producto Pensión | High | Automatizar | UI/E2E | Regresión mínima | 10 (2·1·2·1·2·2) | 1 | Un caso por producto (QA-15). |
| TC-SCTR-1-026 | Productos mezclados en un mismo Excel | High | Automatizar | UI/E2E | Smoke + regresión mínima | 10 (2·1·2·1·2·2) | 1 | Cubre los 3 productos con 1 login y 3 filas: es el smoke más rentable. Crea 3 cotizaciones. Ejerce el paso de una fila a la siguiente. |
| TC-SCTR-1-027 | Oficina Comercial y propuesta que corresponde aceptadas (P1) | High | Automatizar | UI/E2E | Regresión | 10 (2·1·2·1·2·2) | 2 | Verifica Oficina "Lima" y Propuesta Salud 3.20 ingresadas. Usa Tasa Flat (depende de Q-3). |
| TC-SCTR-1-031 | Pairwise: Salud, Tasa Categoria, juego 1 | Medium | Automatizar | UI/E2E | Regresión | 9 (2·1·2·1·1·2) | 3 | Solo un Excel nuevo. Sensible a cambios del catálogo (R7). |
| TC-SCTR-1-032 | Pairwise: Salud, Tasa Flat, juego 2 | Medium | Automatizar | UI/E2E | Regresión | 9 (2·1·2·1·1·2) | 3 | Igual que 031; depende de Q-3 (Tasa Flat). |
| TC-SCTR-1-033 | Pairwise: Pensión, Tasa Categoria, juego 2 | Medium | Automatizar | UI/E2E | Regresión | 9 (2·1·2·1·1·2) | 3 | Igual que 031. |
| TC-SCTR-1-034 | Pairwise: Pensión, Tasa Flat, juego 1 | Medium | Automatizar | UI/E2E | Regresión | 9 (2·1·2·1·1·2) | 3 | Igual que 031; depende de Q-3. |
| TC-SCTR-1-036 | Pairwise: Ambos Productos, Tasa Flat, juego 2 | Medium | Automatizar | UI/E2E | Regresión | 9 (2·1·2·1·1·2) | 3 | Igual que 031; depende de Q-3. |
| TC-SCTR-1-043 | Cotizador: 3 categorías y 2 campos (K1) | High | Automatizar | UI/E2E | Regresión | 10 (2·1·2·1·2·2) | 2 | Verifica cantidad y planilla por categoría (montos distintos a la fila base). Requiere bien resuelto el mapeo de columnas combinadas. |
| TC-SCTR-1-120 | Salud con Propuesta Pensión que no aplica (P7) | High | Automatizar | UI/E2E | Regresión | 9 (2·1·1·1·2·2) | 2 | Det = 1: "no se ingresa" depende de cómo la app muestre el campo (oculto, deshabilitado o vacío, Q32); se verifica el estado del campo, sin la nota del reporte (T-27). |
| TC-SCTR-1-121 | Pensión con Propuesta Salud que no aplica (P7) | High | Automatizar | UI/E2E | Regresión | 9 (2·1·1·1·2·2) | 2 | Igual que 120. |
| TC-SCTR-1-131 | Prima Mínima: Salud con Prima MS, Prima MP vacía | High | Automatizar | UI/E2E | Regresión | 10 (2·1·2·1·2·2) | 2 | Casilla marcada y valor 120.00: verificable en el formulario. |
| TC-SCTR-1-132 | Prima Mínima: Salud con Prima MS vacía y Prima MP informada | High | Automatizar | UI/E2E | Regresión | 10 (2·1·2·1·2·2) | 2 | Casilla no marcada y valor ignorado. |
| TC-SCTR-1-134 | Prima Mínima: Pensión con Prima MS vacía y Prima MP informada | High | Automatizar | UI/E2E | Regresión | 10 (2·1·2·1·2·2) | 2 | Casilla de Pensión marcada con 150.00. |
| TC-SCTR-1-135 | Prima Mínima: Pensión con Prima MS informada y Prima MP vacía | High | Automatizar | UI/E2E | Regresión | 10 (2·1·2·1·2·2) | 2 | Casilla no marcada y valor ignorado. |
| TC-SCTR-1-137 | Prima Mínima: Ambos con Prima MS y Prima MP | High | Automatizar | UI/E2E | Regresión | 10 (2·1·2·1·2·2) | 2 | Ambas casillas marcadas con su valor. |
| TC-SCTR-1-138 | Prima Mínima: Ambos con Prima MS, Prima MP vacía | Medium | Automatizar | UI/E2E | Regresión | 9 (2·1·2·1·1·2) | 3 | Solo Excel nuevo sobre la lógica de 137. |
| TC-SCTR-1-139 | Prima Mínima: Ambos con Prima MS vacía, Prima MP informada | Medium | Automatizar | UI/E2E | Regresión | 9 (2·1·2·1·1·2) | 3 | Igual que 138. |

**Etiquetas propuestas:** `@cotizacion-sctr @web @SCTR-1 @TC-SCTR-1-NNN` en todos; `@smoke` en 001, 002 y 026; `@regresion-min` en 001, 002, 014, 020, 021 y 026; `@regresion` en los 22.

## 5. Dependencias que todavía bloquean la automatización

Los datos de negocio ya están resueltos (RUC 20000000006, Q39; Tasa Categoria / Tasa Flat; juegos 1 y 2 de tarifarios; actividad y subactividad las completa la app, Q40). Quedan:

| # | Dependencia | Bloquea | Responsable |
|---|---|---|---|
| D-1 | **Credenciales en `Automation/.env.qa`** (las pone el humano; nadie las lee ni las imprime). Nombres propuestos, a confirmar por `qa-automation`: `BASE_URL` (`https://plataformadigital.ecom.qas.protectasecuritycloud.pe/extranet`), `SCTR_USER`, `SCTR_PASS`; opcionales `SCTR_USER_INVALIDO` (para 002, ver Q-2) y `SCTR_TIMEOUT_MS`. Además `DB_PATH` hoy es obligatoria en `environment.ts`: hay que volverla opcional o definirla | Todos | Humano / `qa-automation` |
| D-2 | **Exploración de la UI real** con el usuario autorizado (MCP Playwright) para obtener localizadores de login, contratante, formulario, cotizador y número. Sin ella no hay pages | Todos | `qa-automation` |
| D-3 | **Estructura del Excel (Q13, P1)**. La plantilla `docs/SCTR-General.xlsx` (hoja `Cotización`, encabezado en la fila 4) sirve de base, pero choca con la HU vigente: trae columnas `Actividad a Realizar`, `Sub-Actividades` y `Trabajos en Mina`, el ejemplo usa `DNI` y los tarifarios aparecen como `Tarifario Pension SCTR 2026 V1` en lugar de `TARIFARIO PENSIÓN SCTR 2026 V1`. Además `docs/` no está versionado | Ola 1 (lector y Excel de prueba) | QA / PO |
| D-4 | Ajuste de `playwright.config.ts` para `@SCTR-1`: solo chromium, `workers: 1`, sin reintentos (o reintentos solo antes de generar la cotización) | Ejecuciones sin cotizaciones duplicadas | `qa-automation` |
| D-5 | Resultado por fila y global mínimo dentro del flow (Éxito/Fallo, número, hitos en orden, captura del punto de fallo): lo exigen los `then` de 001, 002 y "la fila termina en Éxito" aunque el reporte completo (REQ-10) esté fuera del alcance activo | 001, 002 y todos los de creación | `qa-automation` |

**Precondiciones y riesgos de ejecución:**
- **Cada corrida crea cotizaciones reales en calidad:** 4 con smoke, 7 con regresión mínima y 23 con la completa (el doble si webkit sigue activo). No hay limpieza conocida. Se propone registrar los números creados (caso, fecha, número) como adjunto del reporte y coordinar con el equipo del ambiente la frecuencia y si deben anularse.
- Mismo usuario para todos los escenarios: en paralelo podría cerrar sesiones de otro escenario. Por eso se propone ejecución en serie.
- Volatilidad del catálogo (R7): si cambian los tarifarios o los Tipos de Tasa, fallarán 031 a 036 por datos y no por defecto; el análisis de fallos debe separarlo.
- 002 con contraseña errónea del usuario autorizado puede bloquearlo tras varios intentos y dejar sin ejecución el resto de la suite (Q-2).
- `qa-strategy.md` aún menciona 25 casos activos, 022 en el mínimo estable y 061 en el DoD; tras la ronda 7 son 22 (022, 035 y 061 se fusionaron en 014). Conviene sincronizarla. Esta propuesta usa el estado de la ronda 7.

## 6. Preguntas para el QA

| # | Pregunta | Propuesta por defecto |
|---|---|---|
| Q-1 | ¿Aceptas que los 22 casos se automaticen (ninguno manual), en tres olas (P1 a P3)? | Sí |
| Q-2 | Para 002, ¿qué credencial inválida usamos sin riesgo de bloquear al usuario autorizado? ¿Existe un usuario aparte o uno inexistente? ¿Cuántos intentos fallidos admite calidad? | Usuario inexistente en `SCTR_USER_INVALIDO`; si no se puede, contraseña errónea del mismo usuario y 002 al final de la suite |
| Q-3 | ¿Tasa Flat o el juego 2 de tarifarios muestran o exigen campos adicionales que no estén en el Excel (por ejemplo, un valor de tasa)? | Se confirma en la exploración D-2 |
| Q-4 | Volumen de cotizaciones: ¿con qué frecuencia se puede correr la regresión completa (23 cotizaciones)? ¿Hay que anular las creadas o informar sus números a alguien? | Smoke por cambio, regresión completa a demanda o 1 vez por release |
| Q-5 | ¿Aceptas el smoke 001, 002 y 026 (4 cotizaciones) o prefieres añadir 014? | 001, 002, 026 |
| Q-6 | ¿Confirmas los nombres de variables `BASE_URL`, `SCTR_USER`, `SCTR_PASS` (y opcionales `SCTR_USER_INVALIDO`, `SCTR_TIMEOUT_MS`) para que los cargues en `Automation/.env.qa`? ¿Volvemos `DB_PATH` opcional? | Sí a ambas |
| Q-7 | ¿La plantilla oficial del Excel es `docs/SCTR-General.xlsx`? ¿Quitamos las columnas de actividad, subactividad y Trabajos en Mina, y usamos los nombres de tarifario en mayúsculas y con tilde como en `cases.json`? | Plantilla base sin esas columnas; nombres de tarifario tal como figuran en el catálogo de calidad |
| Q-8 | ¿Reintentos en CI para `@SCTR-1`? Un reintento después de generar la cotización crea otra | 0 reintentos |

## 7. Siguientes pasos (tras tu aceptación)

1. El humano carga las credenciales en `Automation/.env.qa` con los nombres confirmados (Q-6).
2. `qa-automation` (skill `automation-web`) implementa la ola 1: ajustes de `environment.ts` y de la config, `SctrLoginPage`, pages de cotización, `cotizacion-sctr.flow.ts`, lector de la hoja `Cotización`, Excel de prueba, steps y feature; registra el flujo en `Automation/flujos.md`. Si fallan, `qa-healer`.
3. Olas 2 y 3: solo Excel y escenarios nuevos sobre la base.
4. `xray-publisher`: los 22 casos se publican con formato Gherkin (todos automatizables); se publica solo con tu confirmación.

## Decisiones del QA (2026-12-10)

| Pregunta | Decisión |
|---|---|
| Q-1, alcance | Se automatizan los 22 casos activos en las 3 olas, más el caso nuevo de Trabajos en Mina cuando se apruebe (HU v13, Q41). |
| Q-2, credencial inválida (002) | Cualquiera sirve; el usuario autorizado no se bloquea (Q42). |
| Q-3, Tasa Flat y juego 2 | No requieren campos adicionales (Q43). |
| Q-4, frecuencia y limpieza | Sin limpieza: las cotizaciones quedan como data de prueba en calidad (Q44). |
| Q-5, smoke | 001, 002 y 026, como se propuso. |
| Q-6, variables | Se confirman `BASE_URL`, `SCTR_USER` y `SCTR_PASS`; `DB_PATH` pasa a ser opcional. |
| Q-7, plantilla del Excel | `docs/SCTR-General.xlsx`. "Trabajos en Mina" es una casilla que se usa en un caso de prueba (Q41). Las columnas de Actividad y Subactividad se ignoran (Q40). |
| Q-8, reintentos en CI | Sin reintentos (`retries: 0` para `@SCTR-1`). Es coherente con el criterio 10 de la HU ("no hay reintentos automáticos") y evita cotizaciones duplicadas en calidad. |
| Publicación | Todo queda en local: sin commits, sin push y sin publicar en Jira. |

## Actualización tras la HU v13 (2026-12-10)

- **Caso nuevo TC-SCTR-1-156 (Trabajos en Mina = "Si", regla M1):** se automatiza en UI/E2E en calidad, en la **Ola 2** y en la regresión mínima.
  - Comprueba que la casilla quede marcada, que haya resultados visibles y capturados, que aparezca el mensaje de aprobación por técnica sin comparar el texto exacto y que no se muestre número.
  - La fila termina en Éxito con observación (REQ-8.2, REQ-12.2).
  - Pasan a ser **23 casos automatizables** y 24 cotizaciones por corrida de la regresión completa.
- **T-44: queda corregido lo de D-3 y Q-7.** La columna `Trabajos en Mina` **se mantiene** en la plantilla: "Si" marca la casilla y vacía la deja sin marcar (Q45). Las columnas `Actividad a Realizar` y `Sub-Actividades` se ignoran (Q40). Los nombres de tarifario se escriben tal como figuran en el catálogo de calidad.
- **Regresión mínima:** 001, 002, 014, 020, 021, 026 y 156.
- **Configuración de `@SCTR-1`:** solo chromium, 1 worker y `retries: 0`. Hoy `playwright.config.ts` tiene `retries: process.env.CI ? 2 : 0`, así que `qa-automation` debe ajustarlo para SCTR-1.
- **`Automation/.env.qa`:** el QA confirmó que existe. Sus variables (`BASE_URL`, `SCTR_USER`, `SCTR_PASS`) no se leen ni se imprimen.
