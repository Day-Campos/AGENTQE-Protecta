# Revisión de casos de prueba · SCTR-1 (etapa test-cases, iteración 10: rondas 9 a 12, Q47 y negativos, HU/spec/plan v14)

**Veredicto:** APPROVED

Alcance: rondas 9 a 12 (`refinement.md`, `cases.json` → `revision.refinamientos[9..12]`) contrastadas con la spec v14 y la estrategia v14 (§1, §2 R26, tablas M1, G2, G6 y C1 a C3, §5 y §6). La compuerta `history.py gate SCTR-1 --for test-cases` da READY. Los 32 activos son fieles al alcance aprobado. Los hallazgos son de severidad media o baja y no bloquean la aprobación.

| ID | Severidad | Ubicación | Hallazgo | Corrección sugerida |
|---|---|---|---|---|
| T-46 | Media (no bloquea) | Fila 2 de 024, 028, 029, 037, 038, 039, 048 y 155 (`data.filas`: "fila 2 válida de la fila base") | La fila 2 de los ocho negativos es la fila base (Ambos Productos, Tasa Categoria, juego 1, 2.80/3.50, 1/1000.00, 2/2400.00, 1/1500.00, TM vacía), es decir, **la misma fila de entrada que 014**. Hay 9 ejecuciones con esa fila y 9 cotizaciones idénticas en calidad (Q44, sin limpieza). La estrategia §6 lo declara de forma explícita, por eso no bloquea, pero es la misma situación que T-31. Las filas 1 son distintas entre sí y respecto de 014 (solo cambia el campo negativo). | Opcional: usar como fila 2 la fila de un caso de creación ya activo con otra combinación (p. ej. la de 031 o 033), o variar los montos del cotizador en cada negativo. Si se mantiene, dejarlo anotado como decisión del QA. |
| T-47 | Baja | `then` de los 8 negativos de fila ("la fila 2 se procesa") | El oráculo de la fila 2 es débil. G6 exige "alguna Fallo y alguna Éxito"; si la fila 2 también fallara (G7), el global seguiría siendo Fallo y el caso pasaría igual. "Se procesa" no distingue G6 de G7 ni prueba que la fila 1 no contamina a la 2 (R3). | Esperar "la fila 2 termina en Éxito con número de cotización no nulo ni vacío (REQ-11.4, REQ-12.1)". |
| T-48 | Baja | 155 (`then`, rama "si la aplicación aceptara DNI...") | La fila 1 usa DNI 10000001, que además no existe como contratante. Si la app aceptara DNI, la fila igual fallaría por contratante inexistente (como 037), y el caso pasaría sin detectar la contradicción con Q39. La rama condicional solo funciona si se mira la causa. | Esperar que la causa o el mensaje registrado corresponda al tipo de documento no aceptado (o que la opción DNI no esté disponible en el selector), no solo que la fila 1 falle. |
| T-49 | Baja (documental) | `then` de 024, 028, 038 y 039 (continuidad sin "REQ-11.4"); 010 (global Fallo con "regla G2", sin "REQ-10.3"); 029 (cita REQ-5.10 y no REQ-4.1) | Los REQ declarados se verifican, pero algunas subcláusulas no se citan: REQ-11 en 024/028/037/038/039 queda implícito en C3/O-1 y en la continuidad, REQ-4 en 029 en la oficina inconsistente y REQ-3 en 024 en el producto vacío. Es inconsistente con 029, 048 y 155, que sí citan REQ-11.4. | Opcional: citar REQ-11.4 en la continuidad de los cuatro, REQ-10.3 en 010 y REQ-4.1 en 029. |
| T-50 | Nota (riesgo declarado) | 028, 029, 048 (R26, P30) y 029 (`given`: "la aplicación rechaza la oficina y no deja continuar") | Pueden no ser forzables en calidad (la app agrega la oficina; los catálogos pueden no admitir texto libre). En 029, el comportamiento que se prueba está escrito como precondición. La estrategia ya lo cubre (R26, §5: no ejecutable en calidad ≠ defecto). | Ninguna. Pasar el `given` de 029 a un esperado si se reescribe el caso. |
| T-41 | Cerrado | 156 (REQ-10.1) | La estrategia v14 (M1, R24, §5) ya incluye "se registran el número y la observación (REQ-10.1)", así que el esperado de 156 queda alineado. | — |
| T-19 | Baja (sigue abierto) | `tools/testcases.py` | `validate` no tiene en cuenta `active`. `cases.md` ya muestra en la matriz solo los activos. | Antes de publicar, confirmar que se excluyen los 115 inactivos. |

## Verificaciones realizadas
- `python3 tools/testcases.py validate SCTR-1`: `valid: true`, sin errores. La cobertura se recalculó solo con los activos.
- **Conteo:** 147 casos, de los cuales 32 están activos (001, 002 | 014, 020, 021, 026, 027, 031-034, 036, 043, 120, 121, 131, 132, 134, 135, 137, 138, 139, 156 | 010, 024, 028, 029, 037, 038, 039, 048, 155) y 115 inactivos, todos con `inactive_reason`. Coincide con `refinement.md` y con §1 de la estrategia.
- **Ronda 9 (Q47):** 156 espera la casilla marcada (REQ-5.14), los resultados capturados (REQ-7, Q46), un número no nulo ni vacío (REQ-8.2), la presencia del mensaje sin comparar el texto, el registro del número y la observación (REQ-10.1) y Éxito con observación (REQ-12.2). Es fiel a M1 v14.
- **Rondas 10 a 12:** 010 aplica C3 y G2 (sin captura, sin filas, global Fallo). 024, 028, 038 y 039 aplican C3 (framework, sin captura, REQ-5.11). 029, 037, 048 y 155 aplican C1/C2 (captura haya o no mensaje y el mensaje cuando exista, REQ-5.10). Los ocho son lotes de 2 filas, con `data.filas` (N4) y global Fallo citando REQ-10.2 (N1, G6). 037 mantiene [SUPUESTO P6] (R9).
- **Datos:** RUC 20000000006 en todos los activos con fila, salvo los negativos que lo cambian a propósito (037: 20999999990; 039: vacío; 155: DNI 10000001 sintético). Los tarifarios son del catálogo (juego 1 o 2), salvo 048 (TARIFARIO-ZZZ). Trabajos en Mina está vacía en todos, salvo 156 ("Si"). Actividad y subactividad "no se ingresan" (Q40) en todos. No hay PII real ni credenciales en los casos.
- **Filas duplicadas:** se compararon los `data` de los 32 activos (sin `fila_base`, ubicación, actividad, subactividad ni `filas`). No hay dos casos con la misma fila de entrada. La excepción es la fila 2 implícita de los negativos (T-46).
- **REQ en el `then`:** cada REQ declarado se verifica, de forma explícita o por subcláusula o regla (C3 → REQ-11.2, G2 → REQ-10.3, "termina en Éxito" → REQ-12). Ver T-49.
- **Dependencias:** ningún activo depende de un inactivo. La única mención es textual ("antes 022, 035, 061" en 014, T-38). Los negativos no citan casos.
- **`cases.md`:** está sincronizado (matriz con los 32 activos, rama DNI de 155).
- **Catálogo:** no se volvió a consultar. La estrategia registra 0 casos publicados (2026-12-11), así que `reuse: new` es razonable.

## Riesgo residual aceptado por el QA (no es hallazgo)
Sin cambios respecto de la estrategia v14: M2 a M7, G3 a G5, G7, C4, C5, K2 a K6, P2 a P6 y P8, U1 a U5, el almacenamiento del número (T-40) y la búsqueda de secretos. Siguen abiertos T-17, T-18 (regenerar `automation.md` con los 32 activos y la fila 2 de los negativos), T-10 y T-19.

Esta revisión no edita los casos, no aprueba en nombre del humano y no publica nada. La aprobación formal le corresponde al QA: `python3 tools/history.py approve SCTR-1 test-cases --by <nombre>`.

---

# Revisión de casos de prueba · SCTR-1 (etapa test-cases, iteración 9: ronda 8, Trabajos en Mina, HU/spec/plan v13)

**Veredicto:** APPROVED

Alcance: ronda 8 (`refinement.md`, `cases.json` → `revision.refinamientos[ronda 8]`), es decir, el caso nuevo TC-SCTR-1-156 (TM, regla M1) y B3 (columna `trabajos_en_mina` vacía en los activos de creación). Se contrastó con la spec v13 (REQ-5.14, REQ-7, REQ-8.2, REQ-10.1, REQ-12.2) y con la estrategia v13 (tabla M1 a M7, §6 y §7). La compuerta `history.py gate SCTR-1 --for test-cases` da READY. 156 es fiel a REQ-8.2, REQ-12.2 y M1. Los hallazgos son de severidad baja o notas y no bloquean la aprobación.

| ID | Severidad | Ubicación | Hallazgo | Corrección sugerida |
|---|---|---|---|---|
| T-41 | Baja | 156 (`req`: REQ-10; `then`: "se registra la observación de aprobación por técnica en lugar del número (REQ-10.1)") | La estrategia v13 (§7, fila REQ-8.2, y §5, R24) deja **la observación en el reporte como riesgo aceptado**, y la ronda 6 (M1) quitó REQ-10 de los activos que no verifican el reporte. Este esperado no indica dónde se comprueba la observación, así que el oráculo es ambiguo, como pasaba con T-35. Aun así, el contenido es correcto: REQ-8.2 exige registrar la observación. | Citar REQ-8.2 en lugar de REQ-10.1 e indicar el punto de verificación, por ejemplo "figura en el registro de resultado de la fila, en lugar del número" (como el resultado por fila mínimo, D-5 de `automation.md`). Otra opción es quitar REQ-10 del `req` si el QA no quiere verificar el registro. Si se mantiene REQ-10, alinear §7 de la estrategia la próxima vez que se reabra `qa-plan`. |
| T-42 | Nota (no bloquea) | 156 (`then`) | REQ-8.2 también exige "capturar evidencia de esa pantalla final", y M1 lo incluye en la columna Captura/reporte. 156 no lo espera. Es coherente con el alcance (las evidencias, REQ-9, están fuera desde T-26) y con el criterio de salida de la estrategia (§8). | Ninguna. Queda como riesgo residual aceptado, igual que en los demás casos de creación. |
| T-43 | Baja (documental) | 156 (`given`: "regla M1 de la tabla de Trabajos en Mina de la estrategia (REQ-12.2)") | Es una nota de trazabilidad escrita como precondición. En Xray no se puede verificar como paso `Dado`. Es lo mismo que T-38. | Opcional: pasarla a la descripción del caso. |
| T-44 | Baja (fuera de `cases.json`) | `testcases/SCTR-1/automation.md` (D-3, Q-7) | Q-7 propone **quitar la columna Trabajos en Mina** de la plantilla del Excel. Eso contradice la HU v13 y Q45, y 156 la necesita con "Si". | Corregirlo al regenerar `automation.md` (T-18): la plantilla conserva la columna, con "Si" en 156 y vacía en el resto. |
| T-45 | Nota | 001 (`data`) | 001 procesa 1 fila de Ambos Productos, pero no fija sus datos ni `trabajos_en_mina`. El `then` no depende de esos datos, así que no afecta su esperado. | Opcional: al automatizar, usar una fila con la celda vacía para que la fila no termine en Éxito con observación. |
| T-19 | Baja (sigue abierto) | `tools/testcases.py` | `validate` y `markdown` siguen sin tener en cuenta `active`. | Antes de publicar, confirmar que `testplan.py` excluye los 124 inactivos y que publica 156. |

## Verificaciones realizadas
- `python3 tools/testcases.py validate SCTR-1`: `valid: true`, sin errores. La cobertura se recalculó solo con los activos.
- **Conteo:** hay 147 casos, de los cuales 23 están activos (001, 002, 014, 020, 021, 026, 027, 031-034, 036, 043, 120, 121, 131, 132, 134, 135, 137, 138, 139 y 156) y 124 inactivos, todos con `inactive_reason`. Coincide con `refinement.md` (ronda 8) y con §1 de la estrategia.
- **Fidelidad de 156:**
  - Casilla marcada con "Si" (REQ-5.14, Q45).
  - Resultados mostrados y capturados (REQ-7, Q46; es la condición R de M1).
  - Mensaje de aprobación por técnica: se valida solo que aparezca, sin comparar el texto (REQ-8.2).
  - No se muestra ningún número (REQ-8.2), así que no se exige REQ-8.1.
  - Éxito con observación (REQ-12.2).
  - La generación de la cotización se prueba con la pantalla final con el mensaje (HU CA7, Q41). Es coherente con el `when` ("se procesa la cotización").
  - La técnica es DT (M1), la prioridad High y `reuse: new`. El catálogo no tiene casos de "trabajos mina".
  - Los datos coinciden con §6 de la estrategia: Pensión, Tasa Categoria, juego 1, sin Prima MS ni Prima MP y RUC 20000000006 (Q39). No hay PII real.
- **Filas repetidas:** se compararon los `data` de los 23 activos (sin `fila_base`, documento, ubicación ni actividad/subactividad), con la columna Trabajos en Mina y sin ella. No hay ninguna fila repetida. 156 difiere de 021 (Pensión × Categoria × juego 1) en Propuesta Pensión (4.00 frente a 3.50) y en los seis montos del cotizador, además de "Si". También difiere de 033 y 034 en el Tipo de Tasa o el juego.
- **Trazabilidad de 156:** cada REQ declarado se verifica en el `then`: REQ-5 (5.14), REQ-7, REQ-8 (8.2), REQ-12 (12.2) y REQ-10 (ver T-41).
- **B3:** los 21 activos de creación tienen `trabajos_en_mina`. Los 20 que no son TM dicen "(vacía: no se marca, Q45)" y 156 dice "Si". En esos 20 no cambió ningún `then`: siguen esperando el número no nulo ni vacío (REQ-8) y Éxito (REQ-12). Es la regla M6, que la estrategia declara implícita. 026 aplica la celda vacía a sus 3 filas. 001 y 002 no llevan la columna (ver T-45).
- **Dependencias:** ningún activo cita como dependencia a otro caso. Las únicas menciones a inactivos son textuales: "antes 022, 035, 061" en 014, que ya se registró en T-38. 156 no cita ningún caso. Lo que parece una referencia a "150" en 132 a 139 es un monto (150.00).
- **`cases.md`:** está sincronizado. Incluye 156 y la columna Trabajos en Mina.

## Riesgo residual aceptado por el QA (no es hallazgo)
- Las variantes M2 a M5 (sin mensaje, número visible o resultados sin capturar), M7 (otros valores, P-4), la observación en el reporte (REQ-10.1, ver T-41) y la evidencia de la pantalla final (T-42) quedan sin prueba activa, como declara la estrategia v13 (R24, R25).
- El más relevante es **M3/M4 (número visible con la casilla marcada)**, porque daría un falso Éxito con observación si el framework no comprueba que no aparece el número. 156 lo cubre solo en la dirección positiva.
- Siguen abiertos T-17, T-18 (regenerar `automation.md` a partir de los 23 activos, con T-44), T-10 y T-19.

Esta revisión no edita los casos, no aprueba en nombre del humano y no publica nada. La aprobación formal le corresponde al QA: `python3 tools/history.py approve SCTR-1 test-cases --by <nombre>`.

---

# Revisión de casos de prueba · SCTR-1 (etapa test-cases, iteración 8: ronda 7, hallazgos T-31 a T-36)

**Veredicto:** APPROVED

Alcance: ronda 7 (`refinement.md`, `cases.json` → `revision.refinamientos[ronda 7]`), con la HU, la spec y la estrategia v12. Los hallazgos T-31 a T-36 están aplicados correctamente. Los hallazgos nuevos son de severidad baja o documentales y no bloquean la aprobación.

| ID | Severidad | Ubicación | Hallazgo | Corrección sugerida |
|---|---|---|---|---|
| T-37 | Baja | 014 (`technique`, `labels`) | 014 ahora lleva la combinación pairwise Ambos Productos × Tasa Categoria × juego 1 (antes 035), pero sigue con `technique: EP` y sin la etiqueta `pairwise`. Si en Xray se filtra por la etiqueta `pairwise`, salen 5 de las 6 combinaciones y parece que falta un par. | Agregar la etiqueta `pairwise` a 014. La técnica puede seguir siendo EP. |
| T-38 | Baja (documental) | `given` de 014 ("cubre también... antes 022, 035, 061"), 020, 027, 043 ("datos distintos de...", "T-31") y 031-036 ("la cubre 014") | Son notas de trazabilidad del refinamiento escritas como precondiciones. No son dependencias, porque ningún activo necesita que se ejecute otro caso. Sin embargo, al publicarse en Xray como pasos `Dado` no se pueden verificar y nombran casos que estarán inactivos. | Opcional: pasarlas a una nota o descripción del caso, o dejarlas así sabiendo que no son pasos verificables. |
| T-39 | Nota (no bloquea; decisión del QA) | `specs/SCTR-1/qa-strategy.md` §1 y §8 | La estrategia aprobada todavía dice 25 activos y nombra 022, 035 y 061. La diferencia está registrada en `refinement.md` (ronda 7) y los casos son la fuente de verdad. | Ninguna por ahora. Conviene alinearla la próxima vez que se reabra `qa-plan`. |
| T-40 | Nota (riesgo residual) | REQ-8, cláusula "almacenarlo para búsquedas posteriores" | Al fusionar 061 (T-35), ningún activo verifica el almacenamiento del número. Es coherente con el alcance (reporte y evidencias fuera), pero la cláusula queda sin prueba activa. | Agregarla a la lista de riesgo residual aceptado. |
| T-19 | Baja (sigue abierto) | `tools/testcases.py` | `validate` y `markdown` siguen sin tener en cuenta `active`. | Lo mismo que antes. Antes de publicar, confirmar que `testplan.py` excluye los 124 inactivos. |

## Verificaciones realizadas
- `python3 tools/testcases.py validate SCTR-1`: `valid: true`, sin errores. La cobertura se volvió a calcular solo con los activos.
- **Conteo:** hay 146 casos, de los cuales 22 están activos (001, 002, 014, 020, 021, 026, 027, 031-034, 036, 043, 120, 121, 131, 132, 134, 135, 137, 138 y 139) y 124 inactivos, todos con `inactive_reason`. 022, 035 y 061 están inactivos y su motivo es T-31 ("misma fila de entrada que 014").
- **T-31, filas duplicadas:** se compararon los `data` de los 22 activos, primero completos y después solo con los campos de entrada del Excel (producto, propuestas, Tipo de Tasa, tarifarios, primas, cotizador y oficina). No hay ninguna fila repetida. 020 (Salud × Categoria × juego 2), 027 (Salud × Flat × juego 1 × 3.20) y 043 (5/8000.00, 10/15000.00, 3/6000.00) ya no coinciden con 031, 014 ni con ningún otro caso.
- **Pairwise con 014 en lugar de 035:** las combinaciones son 031 S-Cat-1, 032 S-Flat-2, 033 P-Cat-2, 034 P-Flat-1, 014 A-Cat-1 y 036 A-Flat-2. Están cubiertos todos los pares: producto × Tipo de Tasa (6/6), producto × juego (6/6) y Tipo de Tasa × juego (Cat-1: 031 y 014; Cat-2: 033; Flat-1: 034; Flat-2: 032 y 036). El `then` de 014 verifica el producto, el Tipo de Tasa y el tarifario (REQ-5.2), así que la combinación queda comprobada.
- **T-32, trazabilidad:** los 20 casos de creación declaran REQ-5, REQ-8 y REQ-12. Cobertura con los activos: REQ-1 2, REQ-2 2, REQ-3 9, REQ-4 3, REQ-5 20, REQ-8 20, REQ-10 1, REQ-11 1, REQ-12 20 y REQ-13 1. Ningún activo declara REQ-6, REQ-7 ni REQ-9. Cada REQ declarado tiene un esperado que lo verifica (REQ-5 por medio de REQ-5.2 a 5.6 o del RUC de Q39 como precondición).
- **T-33:** 014, 031-034 y 036 esperan "el tarifario de cada sección que la aplicación muestre".
- **T-34:** 026 fija las propuestas de cada fila (Salud 2.80, Pensión 3.50 y Ambos Productos con las dos).
- **T-35 y T-36:** 061 ya no está activo. El título de 027 no dice "con evidencia" y `revision.base` dice "spec v12".
- **Dependencias:** ningún activo cita un `TC-SCTR-1-NNN` de otro caso. Las únicas menciones son textuales ("antes 022/035/061" en 014 y "la cubre 014" en 031-036, que está activo). No son dependencias de ejecución (ver T-38).
- **Datos:** todos usan el RUC 20000000006 (Q39), no hay PII real, no hay marcadores pendientes y las credenciales salen de variables de entorno. `cases.md` ya refleja la ronda 7 (por ejemplo, Propuesta Salud 3.20 en 027).

## Riesgo residual aceptado por el QA (no es hallazgo)
No cambia respecto de la iteración 7. Se suma T-40. Siguen abiertos T-17, T-18 (regenerar `automation.md` a partir de los 22 activos), T-10 y T-19.

Esta revisión no edita los casos, no aprueba en nombre del humano y no publica nada. La aprobación formal le corresponde al QA: `python3 tools/history.py approve SCTR-1 test-cases --by <nombre>`.

---

# Revisión de casos de prueba · SCTR-1 (etapa test-cases, iteración 7: rondas 5 y 6, HU/spec/plan v12)

**Veredicto:** APPROVED

Alcance: rondas 5 y 6 (`refinement.md`, `cases.json` → `revision.refinamientos[5, 6]`) contrastadas con la HU v12, la spec v12 (`requirements.md`) y la estrategia v12 (`qa-strategy.md`, revisión del plan, iteración 5). Compuerta `history.py gate SCTR-1 --for test-cases`: READY. El alcance de 25 activos E2E es una decisión del QA y su riesgo residual está en la estrategia (§1 "Fuera", §2, §8), así que no es un hallazgo. Los hallazgos de esta iteración no bloquean la aprobación.

| ID | Severidad | Ubicación | Hallazgo | Corrección sugerida |
|---|---|---|---|---|
| T-31 | Media (no bloquea) | 014, 022, 035, 043 y 061 (`data`); 020, 027 y 031 (`data`) | Tienen exactamente la misma fila de entrada. 014, 022, 035, 043 y 061 usan Ambos Productos, Tasa Categoria, juego 1, primas vacías y las mismas cantidades y planillas. 020, 027 y 031 repiten la fila de Salud. Con el alcance actual (crear la cotización y obtener el número), son 5 + 3 ejecuciones E2E con la misma entrada y casi el mismo oráculo, y aportan poca cobertura nueva. | Variar los datos para que cada caso cubra algo distinto. Por ejemplo, en 043 usar otras cantidades y planillas (una categoría con un solo trabajador, montos con decimales), en 014 o 022 usar el juego 2 de tarifarios y en 027 usar otra Oficina vigente. La otra opción es fusionar 022, 035 y 061 en un solo caso. |
| T-32 | Baja | Campo `req` de 020-022, 026, 027, 031-036, 043, 131, 134, 137, 138 y 139 (REQ-12); 014, 026, 027, 061, 120 y 121 (REQ-5) | Hay subdeclaración. Todos los casos de creación esperan "la fila termina en Éxito" y usan el RUC 20000000006 (REQ-5.1), y la estrategia (§8) dice "Regla 1 de REQ-12 en los 23 de creación" y "REQ-5.1 en los 23 de creación". Sin embargo, solo 6 casos declaran REQ-12 y 6 casos no declaran REQ-5. En 020-022 el `then` cita "(REQ-12)" pero el `req` no lo incluye. En Xray, la cobertura de REQ-12 y REQ-5 quedará por debajo de la que declara la estrategia. | Agregar REQ-12 a los 17 casos de creación que no lo tienen. Para REQ-5, agregarlo a los 6 casos o matizar §8 de la estrategia ("REQ-5.1 como precondición"). |
| T-33 | Baja | 031-036 (`then`: "Productos, Tipo de Tasa y los tarifarios quedan con los valores de la fila") | En las filas de Salud (031, 032) y de Pensión (033, 034), el esperado exige que los dos tarifarios queden con los valores de la fila. La spec no define si la aplicación muestra el tarifario del producto que no se cotiza (lo mismo pasa con las propuestas, Q32). Si no lo muestra, el esperado no se puede verificar o da un falso Fallo. | Redactarlo como "el tarifario que la aplicación muestre para el producto queda con el valor de la fila" y, si hace falta, confirmarlo con el PO. El pairwise sigue siendo válido (están cubiertos todos los pares). |
| T-34 | Baja | 026 (`data`) | No indica Propuesta Salud ni Propuesta Pensión por fila. Según R-7 (a), una propuesta que corresponde y viene vacía se envía a la aplicación, que la puede rechazar. Con estos datos el resultado no es determinista. | Agregar por fila: Salud con Propuesta Salud 2.80, Pensión con Propuesta Pensión 3.50 y Ambos Productos con las dos. |
| T-35 | Baja | 061 (`then`: "el número se almacena para búsquedas posteriores") | No dice dónde se comprueba. La spec lo deja como [SUPUESTO] ("el almacenamiento es el reporte y un registro por fila") y el reporte (REQ-10.1) está fuera del alcance activo. Tal como está, el oráculo es ambiguo. | Indicar el punto de verificación (p. ej. "el número figura en el registro de resultado de la fila"). Así queda dentro del alcance sin depender del contenido completo del reporte. |
| T-36 | Baja (documental) | 027 (`title`); `revision.base` | El título de 027 todavía dice "con evidencia", pero ese esperado se quitó en T-26. `revision.base` dice "spec v11" y la spec vigente es la v12. | Quitar "con evidencia" del título de 027 y cambiar `revision.base` a "spec v12, qa-strategy v12, Q1-Q40". |
| T-19 | Baja (sigue abierto) | `cases.md`, `tools/testcases.py` | `validate` y `markdown` siguen sin tener en cuenta `active`. | El mismo de iteraciones anteriores. Antes de publicar, confirmar que `testplan.py` excluye los 121 inactivos. |

## Verificaciones realizadas
- `python3 tools/testcases.py validate SCTR-1`: `valid: true`, sin errores. Como `validate` no tiene en cuenta `active`, la cobertura se recalculó solo con los activos.
- **Conteo:** 146 casos, de los cuales 25 están activos (001, 002, 014, 020, 021, 022, 026, 027, 031-036, 043, 061, 120, 121, 131, 132, 134, 135, 137, 138 y 139) y 121 inactivos, todos con `inactive_reason`. 083 está inactivo (T-29). 138 y 139 están activos con `"active": true` explícito (los demás activos no tienen la clave, lo que es equivalente). La lista coincide con §1 de la estrategia.
- **Dependencias:** ningún activo cita un `TC-SCTR-1-NNN` de otro caso, así que ninguno depende de un inactivo. Las reglas que citan (P1, P7, K1, C1, G1) son tablas de la estrategia, no casos.
- **Q40 (HU v12, línea 34; REQ-5.2):** en los 23 casos de creación, `actividad` y `sub_actividad` están como "no se ingresa: la completa la aplicación", y ningún `then` las ingresa ni las valida (P-1 abierta, sin regla de fallo). Es coherente.
- **Pairwise 031-036:** 3 × 2 × 2 = 12 combinaciones, de las que se usan 6. Están cubiertos todos los pares: producto × Tipo de Tasa (los 6), producto × juego (Salud 1/2, Pensión 2/1, Ambos 1/2) y Tipo de Tasa × juego (Categoria-1: 031 y 035; Flat-2: 032 y 036; Categoria-2: 033; Flat-1: 034).
- **Datos:** el Tipo de Tasa es Tasa Categoria o Tasa Flat (Flat en 032, 034 y 036). El juego 2 de tarifarios está en 032, 033 y 036, y el juego 1 en el resto. Todos los casos usan RUC 20000000006 (Q39). No hay marcadores por definir ni PII real (las credenciales salen de variables de entorno y no hay valores en los casos).
- **Rondas 5 y 6:** T-22 (los 23 de creación exigen "número no nulo ni vacío (REQ-8)" o su equivalente en 061), T-24 a T-27 (sin esperados de ubicación, secciones, evidencias ni notas del reporte), T-29 y T-30, M1 (no queda REQ-6 ni REQ-9 en ningún activo, y REQ-10 solo está en 002, que lo verifica), B1 (001 con 1 fila), B2 (020 y 021 sin P8) y B4 (014 y 061). Todos están aplicados.
- **Trazabilidad real:** REQ-1 (001, 002), REQ-2 (001, 014), REQ-3 (020-022, 026, 031-036), REQ-4.1 y 4.3 (027, 120, 121), REQ-5.2 (031-036), REQ-5.3 a 5.5 (tabla de Prima con 7 combinaciones: 131, 132, 134, 135, 137, 138, 139), REQ-5.6 (043), REQ-8 (23), REQ-10.3, 11.1, 11.7 y REQ-13 (002) y REQ-12, regla 1 (ver T-32). Cada REQ declarado se verifica en el `then`, salvo lo indicado en T-35.
- **Técnicas:** EP en producto y login, DT en propuestas, Prima y cotizador, y PAIRWISE en el formulario. Son adecuadas. No hay BVA porque no quedan límites dentro del alcance activo, y eso está declarado en la estrategia.

## Riesgo residual aceptado por el QA (no es hallazgo)
Sin cambios respecto de la estrategia v12: no hay casos negativos en el alcance de creación. Lo más relevante sigue siendo **número nulo o vacío (062, 063)** y **secretos en reporte y logs (074, 007)**. Se mantienen abiertos T-17, T-18 (regenerar `automation.md` a partir de los 25 activos), T-10 y T-19.

Esta revisión no edita los casos, no aprueba en nombre del humano y no publica nada. La aprobación formal le corresponde al QA: `python3 tools/history.py approve SCTR-1 test-cases --by <nombre>`.

---

# Revisión de casos de prueba · SCTR-1 (etapa test-cases, iteración 6: refinamiento ronda 4, solo creación de cotizaciones)

**Veredicto:** APPROVED

Alcance: ronda 4 (`refinement.md`, `cases.json` → `revision.refinamientos[ronda 4]`). Por **decisión del QA**, los casos de cotización validan solo la creación de la cotización con su número, según el producto y los datos del Excel. Quedan 24 activos y 122 inactivos. El recorte de alcance no es un hallazgo; su riesgo residual se describe al final. Ningún hallazgo bloquea la aprobación: son sugerencias de simplificación o de datos.

| ID | Severidad | Ubicación | Hallazgo | Corrección sugerida |
|---|---|---|---|---|
| T-22 | Media (no bloquea) | 020, 021, 022, 026, 027, 031-036, 043, 120, 121, 131, 132, 134, 135, 137 | El oráculo central del nuevo alcance (número de cotización obtenido) solo aparece de forma explícita en 014 y 061. Los demás lo dejan implícito en "la fila termina en Éxito (REQ-12)", que exige N=V. | Agregar a cada `then` un esperado explícito: "se genera la cotización y se obtiene un número de cotización no nulo ni vacío (REQ-8)". |
| T-23 | Media (no bloquea) | 032, 033, 034, 035, 036 (`data`) | 5 de los 22 casos de cotización usan datos por definir (`ACT-2`, `SUB-2`, `TT-2`, `TAR-P2`, `TAR-S2`, "dato por definir P13"). P13 (catálogos vigentes del ambiente) sigue abierta en la estrategia. Sin esos valores, los casos no se pueden ejecutar ni automatizar. | Obtener del equipo del ambiente los valores reales de la segunda actividad, subactividad, Tipo de Tasa y tarifarios antes de automatizar. Si no llegan a tiempo, ejecutar solo 031 y marcar 032-036 como bloqueados por datos. |
| T-24 | Baja (simplificación) | 031-036 (`then` "Departamento, Provincia y Distrito quedan completados por la aplicación (REQ-5.7)") y `given` de ubicación en todos los casos de cotización | Validar la ubicación queda fuera del nuevo alcance. 140 (regla U1) ya está inactivo por esa razón. | Quitar el esperado de REQ-5.7 en 031-036. El `given` puede quedar como precondición. |
| T-25 | Baja (simplificación) | 026 ("en cada fila se muestran solo sus secciones (REQ-6)", "global Éxito") | Las secciones (051-053) y el resultado global quedaron fuera de alcance. | Reducir el caso a: cada fila selecciona su producto y obtiene su número de cotización. |
| T-26 | Baja (simplificación) | 001 (evidencia de inicio de sesión referenciada en el reporte), 027 y 043 (evidencia de hito), 061 (evidencia de pantalla final y número almacenado en el reporte), 043 ("el framework no valida los valores antes de enviarlos") | Las evidencias y el reporte (REQ-9 y REQ-10) quedaron fuera de alcance (065 está inactivo). El esperado de 043 sobre la ausencia de validación del framework no se observa en el camino feliz. | Quitar esos esperados. En 061 se puede mantener "el número no es nulo ni vacío". |
| T-27 | Baja (simplificación) | 120, 121, 132, 135 (nota/observación en el reporte, C4) | La nota en el reporte es REQ-10.1 y queda fuera de alcance. Lo propio del Excel es que el valor que no aplica no se ingresa y la cotización se crea. | Quitar los esperados de nota y captura y mantener "no se ingresa" más "se obtiene el número". |
| T-28 | Baja | 002 (captura, mensaje en el reporte, global Fallo) | Valida reporte, evidencias y resultado global, que están fuera de alcance. Como el QA lo mantiene como login básico, es aceptable. | Opcional: reducirlo a "mensaje de credencial inválida y no se lee el Excel". |
| T-29 | Baja | 083 | Es un caso de tabla de decisión abstracto (G/R/N/F) sin datos de fila ni RUC. En el nuevo alcance duplica a 014 y 061: una fila real que termina en Éxito con número. | Inactivarlo, o dejarlo explícitamente como el oráculo que reutilizan los demás casos. |
| T-30 | Baja | 138, 139 (inactivos, mock) | De las 9 combinaciones de Prima Mínima, la de Ambos Productos con una sola prima informada es camino feliz de "lo ingresado en el Excel" y quedó sin caso activo. | Opcional: reactivarlas como E2E (con el esperado del número) si el QA quiere cubrir todas las combinaciones del Excel para Ambos Productos. |
| T-19 | Baja (sigue abierto) | `cases.md`, `tools/testcases.py` | Con 122 inactivos, el desfase de `cases.md` y de `validate` es mayor. | El mismo de la iteración 5. Antes de publicar, confirmar que `testplan.py` excluye los 122 inactivos. |

## Verificaciones realizadas
- `python3 tools/testcases.py validate SCTR-1`: `valid: true`, sin errores. Como no tiene en cuenta `active`, la cobertura se recalculó solo con los activos.
- **Conteo:** 146 casos, 24 activos (001, 002, 014, 020, 021, 022, 026, 027, 031-036, 043, 061, 083, 120, 121, 131, 132, 134, 135, 137) y 122 inactivos, todos con `inactive_reason` (107 por la ronda 4, 11 de autenticación y 4 por Q39). Los activos no tienen la clave `active`.
- **Coherencia con el alcance:** los 22 activos de cotización son de camino feliz y terminan en Éxito: producto (020-022, 026), Oficina y propuesta (027, 120, 121), formulario pairwise (031-036), cotizador (043), número (061), Prima Mínima (131, 132, 134, 135, 137), ruta del Excel (014) y regla de éxito (083). No queda activo ningún caso de error de fila o de aplicación.
- **Dependencias:** ningún caso activo cita a un caso inactivo (se buscó `TC-SCTR-1-NNN` en todos los campos).
- **Datos:** los 22 casos de cotización usan RUC con 20000000006 (Q39). 001 y 002 no llevan documento y 083 no lleva datos de fila (ver T-29). No hay PII real. `revision.base` ya dice Q1-Q39 (T-21 resuelto). La excepción son los marcadores de P13 (ver T-23).
- **Cobertura con los activos (número de casos):** REQ-1 2, REQ-2 2, REQ-3 10, REQ-4 3, REQ-5 15, REQ-6 1, REQ-7 0, REQ-8 1 (explícito; implícito en todos vía REQ-12), REQ-9 4, REQ-10 6, REQ-11 1, REQ-12 6, REQ-13 1.

## Riesgo residual aceptado por el QA (no es hallazgo)
- Quedan sin prueba activa REQ-7 (los 7 conceptos de resultado), los caminos de error de REQ-2 a REQ-8 (Excel inválido, celdas vacías, catálogos inexistentes, contratante inexistente, ubicación, secciones, número nulo o vacío) y, en la práctica, REQ-9 a REQ-13 (evidencias, reporte, manejo de errores, condición de éxito con fallos y fin de la ejecución). Las menciones que todavía hay en los activos son incidentales (ver T-24 a T-28).
- El más relevante es **número nulo o vacío (062, 063)**. El nuevo alcance se centra en el número, pero el framework no tiene prueba de que detecte su ausencia. Sigue vigente el de secretos en reporte y logs (074, 007), señalado en la iteración 5.
- T-20 deja de aplicar (REQ-5.9 sin caso activo). Se mantienen abiertos T-17, T-18 (al regenerar `automation.md`, partir de los 24 activos), T-03 y T-10.

Esta revisión no edita los casos, no aprueba en nombre del humano y no publica nada. La aprobación formal le corresponde al QA: `python3 tools/history.py approve SCTR-1 test-cases --by <nombre>`.

---

# Revisión de casos de prueba · SCTR-1 (etapa test-cases, iteración 5: refinamiento ronda 3, login básico y RUC de 11 dígitos)

**Veredicto:** APPROVED

Alcance: cambios de la ronda 3 (`refinement.md`, `cases.json` → `revision.refinamientos[ronda 3]`), cierre de T-11 a T-18 y efecto sobre lo aprobado antes. La iteración 4 (CHANGES_REQUESTED) queda en el historial de git. La reducción de los casos de autenticación es una **decisión del QA**, así que no se trata como hallazgo. Su riesgo residual se describe al final.

Los hallazgos de esta iteración son de severidad baja y no bloquean la aprobación. Se pueden atender en una ronda posterior o antes de publicar.

| ID | Severidad | Ubicación | Hallazgo | Corrección sugerida |
|---|---|---|---|---|
| T-19 | Baja | `testcases/SCTR-1/cases.md` (matriz de trazabilidad y fichas); `tools/testcases.py` (`validate`, `markdown`) | `testcases.py` no tiene en cuenta `active`. En la matriz, REQ-1 sigue con 13 casos y REQ-5/REQ-11 siguen listando 040, 041, 101 y 102. Las fichas de los 15 inactivos no dicen que lo están y `validate` calcula la cobertura con todos los casos, incluidos los inactivos. Quien apruebe leyendo `cases.md` ve una cobertura de autenticación que ya no existe. | Hacer que `markdown` marque los inactivos (con su `inactive_reason`) y los excluya de la matriz o los distinga en ella. Opcionalmente, que `validate` informe la cobertura solo con los casos activos. Es una mejora de la herramienta, no de los casos. |
| T-20 | Baja | Trazabilidad de REQ-5.9 (validaciones vigentes) | REQ-5.9 solo se citaba explícitamente en 040, 041, 101 y 102, que ahora están inactivos. La cláusula sigue cubierta en la práctica por 155 (la aplicación rechaza un tipo de documento que no acepta) y por 037 (contratante inexistente, REQ-5.10), pero ningún caso activo la nombra. | Agregar "REQ-5.9" al `then` de 155 (p. ej. "...la fila 1 es inválida (REQ-5.9, REQ-5.10, O-1)"), para que la trazabilidad fina de la estrategia (§ trazabilidad, fila REQ-5.9 a 5.11) quede explícita. |
| T-21 | Baja | `cases.json` → `revision.base` | Todavía dice "Q1-Q36". Los casos ya usan Q37, Q38 y Q39. | Actualizar a "Q1-Q39" en la próxima edición. |
| T-17 | Baja (sigue abierto, opcional) | TC-SCTR-1-103 (`00012345`), TC-SCTR-1-019 | No se aplicó. Ya no impide aprobar: 103 se lee como prueba de lectura del Excel (mock), y su `then` delega la validez a la aplicación (Q18). | El mismo de la iteración 4, si el QA lo quiere. |
| T-18 | Baja (diferido, fuera de `cases.json`) | `testcases/SCTR-1/automation.md` | Sigue desfasado (marcador, P5 como bloqueante, conteos). Se acordó regenerarlo después de la aprobación. | Al regenerarlo con el automation-strategist, **excluir los 15 inactivos** del alcance automatizable (los E2E 003 y 005, y los mock 004, 006, 068, 074, 091, 093 y 095) y partir de 131 activos. |

## Verificaciones realizadas
- `python tools/testcases.py validate SCTR-1`: `valid: true`, sin errores. Como `validate` no considera `active`, la cobertura se recalculó aparte usando solo los activos.
- **Inactivos:** son exactamente 15, todos con `"active": false` e `inactive_reason`: 003, 004, 005, 006, 007, 068, 074, 091, 093, 095 y 096 (autenticación) y 040, 041, 101 y 102 (longitud de RUC, Q39). Los 131 activos no tienen la clave `active`. `testplan.py` (`is_inactive`) los trata como activos, así que es coherente.
- **Cobertura de REQ-2 a REQ-13 con los casos activos (número de casos):** REQ-2 23, REQ-3 13, REQ-4 15, REQ-5 64, REQ-6 7, REQ-7 5, REQ-8 5, REQ-9 18, REQ-10 27, REQ-11 55, REQ-12 41, REQ-13 12. Ningún REQ quedó sin cobertura. Detalle de subcláusulas:
  - Lo único que se perdió en REQ-2 a REQ-13 es la mención explícita de REQ-5.9 (ver T-20).
  - REQ-13 mantiene sus dos salidas anticipadas: autenticación fallida (002) y Excel inválido (008 a 013, 092, 111). También mantiene el camino feliz (094) y "Sin datos" (016, 154). Se pierde el DT "Excel inválido + credencial inválida" (091) y la transición inválida (095). Ambos son de autenticación y entran en la decisión del QA.
  - Regla de captura: C1 sigue con 002, C2 con 8 casos activos fuera de login (p. ej. secciones y cotización sin mensaje) y C3 con 6 casos.
- **Referencias colgantes:** ningún caso activo cita a un caso inactivo (se buscaron `TC-SCTR-1-NNN` y números sueltos de los 15 IDs). 019 remite a 103, que está activo.
- **T-12:** "P5" ya no aparece como referencia al contratante. Las únicas dos apariciones que quedan son de la tabla P de propuestas (117: "regla P5, Q35"; 122: "(P5)") y son correctas. Q39 figura en `history/SCTR-1/meta.json` y aparece 93 veces en los textos de los casos, lo que coincide con `refinement.md`.
- **T-13:** comprobé el dígito verificador de 20999999990 (módulo 11, pesos 5,4,3,2,7,6,5,4,3,2) y es válido (0). Está en 037 y 099. El valor anterior 20999999999 solo aparece en el registro histórico de la ronda 2, lo cual es correcto.
- **T-11, T-14 y T-15:** quedan resueltos porque sus casos (040, 041, 101 y 102) están inactivos por Q39, no por corrección. Es aceptable: con la regla de solo 11 dígitos y el RUC de prueba fijo, el BVA de longitud deja de ser alcance.
- **T-16:** el `then` de 155 cubre las dos ramas. Si se rechaza, la fila es inválida con captura (REQ-5.10, O-1). Si se acepta DNI, se registra como hallazgo para el PO porque contradice Q39. 155 ya está en `revision.nuevos`. Usa DNI 10000001 (sintético) y la fila 2 usa 20000000006.
- **No se rompió lo aprobado:** fuera de las referencias P5 → Q39, el RUC de 037 y 099 y el caso 155, no cambiaron `then`, técnicas, etiquetas ni prioridades de los casos activos. Los esperados de C1 a C5, G1 a G7, REQ-12, K, P y U no se tocaron.
- **`cases.md`:** el contenido está sincronizado (Q39, 20999999990 y la nueva rama de 155 aparecen), pero no muestra la condición de inactivo (ver T-19).
- **Datos:** sin PII real. Los RUC son sintéticos o el de prueba del ambiente que indicó el QA (Q39).
- **Reuse:** todos `new`. Es razonable porque el catálogo no tenía coincidencias.

## Riesgo residual aceptado por el QA (no es hallazgo)
Con 001 y 002 como únicos casos activos de autenticación, quedan sin prueba activa:
- REQ-1.4 (usuario bloqueado) y REQ-1.5 (usuario sin permisos), con y sin mensaje.
- REQ-1.2 y la ausencia de secretos en Excel, repositorio, reporte, logs y evidencias (007 y 074).
- Login único verificado en mock (068). 001 lo cubre en E2E.
- El orden autenticación → Excel con Excel inválido (091), la transición inválida (095) y la sesión expirada a mitad del lote (096, P16).

El más relevante es el de **secretos en reporte y logs (074, 007)**, porque es de seguridad y cuesta poco: es una inspección estática o una búsqueda en los artefactos. Se recomienda que el QA lo tenga en cuenta, por ejemplo como verificación manual en la regresión (QA-15) o reactivando 074, aunque no es obligatorio. También hay que tener en cuenta que REQ-1.6 (registro del error de autenticación) solo se verifica con credencial inválida y mensaje visible (002, C1).

## Estado de los hallazgos de la iteración 4
- **Resueltos:** T-12, T-13 y T-16 (corregidos), y T-11, T-14 y T-15 (casos inactivos por Q39).
- **Abiertos (no bloquean):**
  - T-17: opcional.
  - T-18: se regenera después de la aprobación (ver la nota sobre los inactivos en la tabla).
  - T-03: la estrategia sigue desfasada (P27, "solo RUC" en REQ-5.1/P19, P5 ya no bloquea y la reducción de autenticación). Queda abierto a propósito para no vencer la aprobación de `qa-plan`. Conviene actualizarla en la próxima ronda de estrategia.
  - T-10: opcional.

Esta revisión no edita los casos, no aprueba en nombre del humano y no publica en Xray ni en Jira. La aprobación formal le corresponde al QA: `python3 tools/history.py approve SCTR-1 test-cases --by <nombre>`. Antes de publicar con `testplan.py`/`xray-publisher`, hay que confirmar con el QA que los 15 inactivos pasan a Inactivo y no se publican como casos activos.
