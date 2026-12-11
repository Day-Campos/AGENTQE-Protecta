# Refinamiento de casos · SCTR-1

## Ronda 1 · 2026-12-10

Origen: hallazgos de `testcases/SCTR-1/review.md` (iteración 3) y respuestas del PO Q37 y Q38 (`history/SCTR-1/meta.json`). El QA confirmó la propuesta antes/después. No se alteran reglas de negocio de la spec: Q37 encaja en REQ-5.8 (R-8) y Q38 en la fila "otro fallo del framework" de REQ-11.

| Caso | Campo | Antes | Después | Motivo |
|---|---|---|---|---|
| TC-SCTR-1-023 | title | "Producto no reconocido: fila inválida y fallida [SUPUESTO P29]" | "Producto no reconocido: fila inválida detectada por el framework (Q38)" | Respuesta del PO Q38 (resuelve P29) |
| TC-SCTR-1-023 | given | "[SUPUESTO P29] el framework valida el dominio cerrado del producto (REQ-3) antes de usar la aplicación" | "el framework valida el producto contra Salud, Pensión y Ambos Productos al validar el Excel, antes de interactuar con la aplicación (Q38)" | Q38 |
| TC-SCTR-1-023 | then | "la fila 1 se registra como inválida y fallida con la causa (REQ-5)"; "[SUPUESTO P29] detalle del framework sin captura (regla C3); si la detecta la aplicación, aplica captura... (C1/C2)"; fila 2 se procesa; global Fallo | "la fila 1 se registra como inválida (Fallo) con el motivo en el reporte (Q38)"; "no se procesa la cotización de la fila 1 en la aplicación y no se toma captura (Q38, regla C3)"; "la fila 2 se procesa (REQ-11.4)"; "resultado global Fallo" (sin la alternativa de la aplicación) | Q38 |
| TC-SCTR-1-143 | title | "... escenario excepcional solo en mock (regla U4, Q34)" | "... fila Fallida, solo en mock (regla U4, Q37, Q34)" | Respuesta del PO Q37 (resuelve P28) |
| TC-SCTR-1-143 | then | detecta y registra (Q34); "resultado (Fallo o 'no aplica') no definido... sin criterio de aprobación hasta responder P28"; "no se ejecuta en el ambiente de calidad ni con el Excel estándar" | "la automatización detecta que los campos de ubicación no se presentan o no están habilitados cuando deberían estar disponibles"; "la fila se registra como Fallida (Q37), con captura del punto de fallo (O-1) y sin ejecutar sus pasos restantes (R-8, REQ-5.8)"; "el caso se ejecuta solo en mock / prueba controlada, fuera del flujo estándar con el Excel (Q34, Q37)". Labels sin cambio (mock) | Q37; resuelve también T-06 (ya hay oráculo) |
| 32 casos E2E: TC-SCTR-1-014, 020, 021, 022, 026, 027, 029, 031, 032, 033, 034, 035, 036, 043, 047, 048, 051, 052, 053, 056, 057, 058, 061, 065, 120, 121, 131, 132, 134, 135, 137, 140 | data.nro_documento | "10000001 (sintético)" | "<CONTRATANTE_PRUEBA_QA> (contratante de prueba autorizado del ambiente, P5)" | Hallazgo T-02. Los casos mock conservan "10000001 (sintético)"; ningún E2E usaba el DNI en otro campo o texto |
| TC-SCTR-1-151 | given | "alcanzabilidad: ... (p. ej. ubicación no completada registrada, R-8)" | "alcanzabilidad: ... (p. ej. fallo de secciones registrado, REQ-6, cuando la aplicación permite continuar; Q36)" | Hallazgo T-04 |
| TC-SCTR-1-073 | (caso completo) | Caso "Reporte sin filas procesadas por Excel inválido (regla G2)" | Eliminado; anotado en `revision.eliminados` y `revision.motivos_eliminados` | Hallazgo T-05: duplicado de TC-SCTR-1-010 |
| TC-SCTR-1-071 | then | "resultado global Fallo (REQ-10.2)"; "la fila 2 registra su causa" | + "la fila 2 incluye captura del punto de fallo y el mensaje cuando exista (O-1)" | Hallazgo T-07 |
| TC-SCTR-1-081 | then | 4 esperados (misma sesión, sin contaminación, patrón de resultados, global Fallo) | + "cada fila fallida dentro de la aplicación (sección y ubicación) tiene captura del punto de fallo; la fila inválida se registra con o sin captura según dónde se detecte (reglas C1 a C3)" | Hallazgo T-07 |
| TC-SCTR-1-152 | given | tres filas simuladas (nota Prima MS, nota propuesta no ingresada, mensaje REQ-5.13) | cuatro filas; la cuarta "con observación por validación de propuesta que deja completar (Q35)" | Hallazgo T-08 |
| TC-SCTR-1-152 | then | "las tres filas son Éxito (REQ-12; Q35 para la propuesta)" | "las cuatro filas son Éxito (REQ-12; Q35 para la propuesta)"; se conserva "las notas y mensajes no cuentan como fallo registrado" | Hallazgo T-08 |
| TC-SCTR-1-152 | data.extras | "nota / observación / mensaje 5.13" | "nota / observación / mensaje 5.13 / observación por validación de propuesta que deja completar (Q35)" | Hallazgo T-08 |
| (revision) | notas | (sin explicación del hueco 144) | "TC-SCTR-1-144: ID no asignado (sin caso)" | Hallazgo T-09 |

Resultado: 146 → 145 casos. `python tools/testcases.py validate SCTR-1`: valid, sin errores. `cases.md` regenerado con `testcases.py markdown`.

Pendiente: la aprobación de `test-cases` caducó al cambiar `cases.json`; la debe volver a dar el QA.

## Ronda 2 (2026-12-10): documento solo RUC

Origen: el QA indica que la aplicación acepta solo RUC actualmente y que el contratante de prueba del ambiente de calidad es el RUC 20000000006 (registrado como Q39; en la estrategia, P5 es otra pregunta: perfiles bloqueado y sin permisos). La HU y la spec no cambian: ya delegan la validez del documento en la aplicación (REQ-5.1, Q18).

| Cambio | Casos |
|---|---|
| `tipo_documento` DNI → RUC | 91 |
| `<CONTRATANTE_PRUEBA_QA>` → 20000000006 | 32 E2E |
| `10000001` → 20000000006 | 56 mock |
| Contratante inexistente con RUC sintético 20999999999 | 037, 099 |
| BVA sobre RUC (11 dígitos): 10, 11 (borde válido), 12 y 8 (longitud de DNI con tipo RUC) | 101, 041, 102, 040 |
| Nuevo: Tipo Documento distinto de RUC (DNI), exploratorio | TC-SCTR-1-155 |

Total: 146 casos. Confirmado por el QA ("confirmo").

## Ronda 3 (2026-12-10): login básico y RUC de 11 dígitos

Origen: el QA pide solo los casos básicos de autenticación, porque el foco son los de cotización, e indica que el RUC tiene solo 11 dígitos y que se usa el RUC de prueba 20000000006 (Q39). También se corrigen los hallazgos T-11 a T-16 del qa-reviewer (iteración 4). Los casos no se borran: pasan a Inactivo (`"active": false`, con `inactive_reason`).

| Cambio | Casos |
|---|---|
| Inactivos por autenticación (solo quedan 001 y 002) | 003, 004, 005, 006, 007, 068, 074, 091, 093, 095, 096 |
| Inactivos por longitud de RUC (resuelve T-11, T-14 y T-15) | 040, 041, 101, 102 |
| Contratante de prueba referenciado como Q39 en lugar de P5 (T-12) | 93 textos |
| RUC inexistente 20999999990, con dígito verificador válido (T-13) | 037, 099 |
| 155: resultado si la app acepta DNI y registro en `revision.nuevos` (T-16) | 155 |

Total: 146 casos, de los cuales 131 están activos y 15 inactivos. Consecuencia aceptada por el QA: REQ-1 conserva solo login exitoso y credencial inválida. Las cláusulas de usuario bloqueado, usuario sin permisos, login único con varias filas y ausencia de secretos quedan sin prueba activa, y la P5 deja de bloquear.

## Ronda 4 (2026-12-10): solo creación de cotizaciones

Origen: el QA define que los casos de cotización deben validar solo la creación de cotizaciones con su número, según el producto y lo ingresado en el Excel, y nada más. La HU y la spec no cambian: el recorte es solo de los casos de prueba y es una decisión del QA.

| Cambio | Casos |
|---|---|
| Activos de login | 001, 002 |
| Activos de creación de cotización (22) | 014, 020, 021, 022, 026, 027, 031-036, 043, 061, 083, 120, 121, 131, 132, 134, 135, 137 |
| Pasan a Inactivo por alcance | 107 casos: errores de Excel, de fila y de aplicación, timeout, reintentos, estados, resultado global, secciones, resultados, ubicación, evidencias, reporte, exploratorios y casos mock |
| `revision.base`: de Q1-Q36 a Q1-Q39 | T-21 |

Total: 146 casos, de los cuales 24 están activos y 122 inactivos.

Riesgo aceptado por el QA: REQ-9 a REQ-11 (evidencias, reporte y manejo de errores) y los caminos de error de REQ-2 a REQ-8 quedan sin prueba activa. REQ-12 conserva solo el camino de Éxito y REQ-13 solo la salida por credencial inválida (002). T-20 deja de aplicar: REQ-5.9 tampoco tiene caso activo.

## Ronda 5 (2026-12-10): HU v12 (Q40) y simplificación al alcance de creación

Origen: HU v12. Según Q40, Actividad a Realizar y Sub Actividades las completa la aplicación y no vienen del Excel. También se aplican los hallazgos T-22 a T-30 del qa-reviewer (iteración 6), confirmados por el QA.

| Cambio | Casos |
|---|---|
| Q40: actividad y subactividad no se ingresan. El pairwise pasa a producto × Tipo de Tasa × tarifarios (6 de 12, todos los pares cubiertos) | 031-036 y datos de todos los activos |
| T-22: se exige de forma explícita un número de cotización no nulo ni vacío (REQ-8) | todos los activos de cotización |
| T-24 a T-27: se quitan los esperados de ubicación, secciones, evidencias y notas del reporte | 031-036, 026, 001, 027, 043, 061, 120, 121, 132, 135 |
| T-29: pasa a Inactivo | 083 |
| T-30: se reactivan como E2E (Ambos Productos con una sola prima mínima informada) | 138, 139 |

Total: 25 casos activos (2 de login y 23 de creación de cotización) y 121 inactivos. T-23 queda resuelto: el segundo Tipo de Tasa es Tasa Flat y los tarifarios salen del catálogo de calidad (ronda 6).

## Ronda 6 (2026-12-10): ajustes de la revisión del plan y datos reales

Origen: hallazgos M1, B1, B2 y B4 del qa-reviewer sobre el plan (iteración 5) y respuesta del QA a P13 con el catálogo de calidad.

| Cambio | Casos |
|---|---|
| Tipo de Tasa: Tasa Categoria y Tasa Flat | 032, 034, 036 (Tasa Flat) |
| Juego 1 de tarifarios: TARIFARIO PENSIÓN SCTR 2026 V1 y TARIFARIO DE SALUD CANALES V1. Juego 2: TARIFARIO PENSIÓN SCTR 2026 V3 y TARIFARIO SALUD CANALES V2 | activos (juego 2 en 032, 033, 036) |
| M1: se quitan REQ-6, REQ-9 y REQ-10 de los casos que no los verifican | 001, 026, 027, 043, 061, 120, 121, 132, 135 |
| B1: login exitoso con 1 fila | 001 |
| B2: se quita la expectativa de nota P8 | 020, 021 |
| B4: número no nulo ni vacío y fila en Éxito | 014, 061 |

Ningún caso activo queda bloqueado por datos.

## Ronda 7 (2026-12-10): hallazgos T-31 a T-36 (iteración 7)

Origen: hallazgos del qa-reviewer, confirmados por el QA (opción B).

| Cambio | Casos |
|---|---|
| T-31: 022, 035 y 061 tenían la misma fila que 014 y se fusionan en 014, que pasa a cubrir Ambos Productos, la combinación pairwise Ambos × Tasa Categoria × juego 1 y la obtención del número | 014; 022, 035 y 061 pasan a Inactivo |
| T-31: se varían los datos para no repetir filas | 020 (juego 2), 027 (Tasa Flat y Propuesta Salud 3.20), 043 (otros montos del cotizador) |
| T-32: se declaran REQ-5 y REQ-12 en los casos de creación | casos de creación activos |
| T-33: se espera el tarifario de cada sección que la aplicación muestre | 014, 031-034, 036 |
| T-34: se fijan las propuestas de cada fila | 026 |
| T-35: el almacenamiento del número sale del alcance activo al fusionarse 061 | — |
| T-36: título de 027 sin "con evidencia"; `revision.base` a spec v12 | 027 |

Total: 22 casos activos (2 de login y 20 de creación de cotización) y 124 inactivos.

## Ronda 8 (2026-12-10): Trabajos en Mina (HU v13)

Origen: HU v13, spec v13 y plan v13 aprobados. Q41, Q45 y Q46 sobre Trabajos en Mina, y hallazgo B3 del qa-reviewer (plan, iteración 6).

| Cambio | Casos |
|---|---|
| Caso nuevo TM (regla M1): Pensión, Tasa Categoria, juego 1, Trabajos en Mina = Si, Propuesta Pensión 4.00 y montos propios (2/3000.00, 8/12000.00, 4/9000.00), para no repetir la fila de 021. Se espera que la casilla quede marcada, que se capturen los resultados, que aparezca el mensaje de aprobación por técnica y que no haya número: Éxito con observación | TC-SCTR-1-156 |
| B3: `trabajos_en_mina = (vacía)` en los datos | los 20 activos de creación |

Total: 147 casos, de los cuales 23 están activos (2 de login y 21 de creación) y 124 inactivos.

## Ronda 9 (2026-12-11): Trabajos en Mina con número (HU v14, Q47)

Origen: la ejecución E2E de la ola 2 (cotización 400964) mostró que con Trabajos en Mina = "Si" la aplicación sí genera número, además del mensaje de pendiente de aprobación por el área técnica. El QA confirmó que es correcto (Q47).

| Cambio | Casos |
|---|---|
| El esperado pasa a: número no nulo ni vacío y mensaje de aprobación técnica = Éxito con observación. Se registran el número y la observación. Antes se esperaba el mensaje sin número | TC-SCTR-1-156 |

Total sin cambios: 23 activos y 124 inactivos.

## Ronda 10 (2026-12-11): casos negativos

Origen: el QA pide incluir algunos casos negativos. Se reactivan como E2E los que se pueden ejecutar contra la app real sin mock:

| Caso | Negativo |
|---|---|
| 010 | Excel con formato incorrecto: la ejecución finaliza y el resultado global es Fallo (no crea cotizaciones) |
| 024 | Producto vacío: el framework marca la fila como inválida, sin captura, y la fila 2 se procesa |
| 029 | Oficina Comercial inexistente: fila inválida con captura y mensaje. **Riesgo:** en la app real la oficina la agrega la aplicación desde la fila del broker, así que puede no poder forzarse |
| 037 | Contratante inexistente (RUC 20999999990): fila inválida con captura [SUPUESTO P6] |
| 048 | Tarifario inexistente: fila inválida con captura |

Total: 28 activos (2 de login, 21 de creación y 5 negativos) y 119 inactivos.

## Ronda 11 (2026-12-11): ajustes de los negativos (revisión del plan, iteración 7)

| Hallazgo | Cambio | Casos |
|---|---|---|
| T1 | Lote de 2 filas (fila 1 negativa, fila 2 válida). Verifican que la fila 2 se procese y que el resultado global sea Fallo | 029, 048 |
| T2 | Declaran REQ-10 y verifican el resultado global Fallo | 024, 029, 037, 048 |
| T5 | El mensaje de la aplicación se espera solo cuando exista (C1/C2) | 029 |

## Ronda 12 (2026-12-11): más negativos (grupo "negativos de fila")

Origen: el QA pide más casos negativos y elige el grupo de negativos de fila. Se reactivan como E2E en lote de 2 filas (fila 1 negativa, fila 2 válida), con resultado global Fallo (REQ-10.2):

| Caso | Negativo | Quién lo detecta |
|---|---|---|
| 028 | Oficina Comercial vacía | Framework, sin captura (C3) |
| 038 | Tipo Documento vacío | Framework, sin captura (C3) |
| 039 | Nro Documento vacío | Framework, sin captura (C3) |
| 155 | Tipo Documento DNI. La aplicación acepta solo RUC (Q39): pasa de exploratorio a E2E con esperado definido | Aplicación, con captura (O-1) |

Total: 32 activos (2 de login, 21 de creación y 9 negativos) y 115 inactivos.

## Ronda 13 (2026-12-11): ajustes de la revisión de casos (iteración 10)

| Hallazgo | Cambio | Casos |
|---|---|---|
| T-46 | La fila 2 usa montos de Obrero distintos en cada caso, para no repetir la fila de 014 | 024, 028, 029, 037, 038, 039, 048, 155 |
| T-47 | La fila 2 debe terminar en Éxito con número no nulo ni vacío (REQ-11.4, REQ-8.1) | los mismos 8 |
| T-48 | La causa registrada debe corresponder al tipo de documento no aceptado | 155 |
| T-49 | Citas de REQ-10.3 en 010 y de REQ-4.1 en 029 | 010, 029 |

## Ronda 14 (2026-12-11): solo casos prioritarios

Origen: el QA pide revisar todos los casos (activos e inactivos) y quedarse solo con los prioritarios para la HU, sin repetidos ni inciertos. Se revisaron los 32 activos y el detalle completo de los 115 inactivos; no se reactiva ninguno (son repetidos del 014, quedan fuera por decisiones previas del QA, no se pueden provocar en la app real, validan el reporte o el framework, o usan data anterior a Q40 y al catálogo de tarifarios).

| Caso | Campo | Antes → Después | Motivo |
|---|---|---|---|
| 027 | active | true → false | Repetido de 032 (Salud, Tasa Flat) |
| 031 | active | true → false | Repetido de la fila 1 de 026 |
| 033 | active | true → false | Repetido de 021; el tarifario Pensión V3 lo cubre 036 |
| 043 | active | true → false | Repetido de 014; solo cambian los montos |
| 138, 139 | active | true → false | Combinaciones de prima ya cubiertas por 131, 134 y 137 |
| 028, 038, 039 | active | true → false | Misma regla de celda obligatoria vacía que 024 |
| 029 | active | true → false | Incierto: P30 abierta e inestable en el ambiente |
| 120, 121, 132, 135 | active | true → false | Reglas del framework, no de creación de la cotización |

Total: 18 activos (2 de login, 11 de creación, 5 negativos) y 129 inactivos.

## Ronda 15 (2026-12-11): tarifario de Pensión en el 036

Origen: el PO indica, por medio del QA, que el "TARIFARIO PENSIÓN SCTR 2026 V3" está fallando (con él, la Propuesta de Pensión queda deshabilitada y la cotización no se completa). No se registra como defecto del alcance de SCTR-1.

| Caso | Campo | Antes → Después | Motivo |
|---|---|---|---|
| 036 | data.tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V3 → TARIFARIO PENSIÓN SCTR 2026 V1 | V3 está fallando, según el PO; V1 ya funciona en 014, 021 y 026 |
| 036 | title | "…, tarifarios 2" → "…, Tarifario Salud V2 y Tarifario Pensión V1" | Refleja la nueva data |

El Tarifario Salud del 036 sigue siendo "TARIFARIO SALUD CANALES V2".
