# Casos de prueba · SCTR-1

> Generado por `python3 tools/testcases.py markdown SCTR-1` desde `cases.json`. No editar a mano.

> **Activos:** 18 · **Inactivos:** 129 (listados al final, en [Casos inactivos](#casos-inactivos)).

## Resumen

**Total:** 18 · new: 18

| Técnica | Casos |
|---|---|
| DT | 4 |
| EP | 11 |
| PAIRWISE | 3 |

## Técnica por requisito

| REQ | Técnica | Justificación |
|---|---|---|
| REQ-1 | EP | 4 clases de usuario (autorizado, credencial inválida, bloqueado, sin permisos) + DT con/sin mensaje: con O-1 la captura es siempre, el mensaje cuando exista; la autenticación es el primer paso (Q26) |
| REQ-2 | EP | una clase por causa de Excel inválido (tras login exitoso, sin captura); BVA 0/1/N filas con 0 filas = 'Sin datos' (Q27); EP de espacios: inicio/final se recortan, internos se conservan, solo espacios = celda vacía según el tipo de campo (Q23, Q30) |
| REQ-3 | EP | 3 productos válidos + no reconocido + vacío |
| REQ-4 | DT | tabla de propuestas P1 a P8 (corresponde según la app × informada/vacía × respuesta de la app, Q32, R-7 (a), Q35) + EP de Oficina (válida, vacía, inexistente) |
| REQ-5 | DT | DT del cotizador K1 a K6 con cobertura N5 (K1 en 3 categorías × 2 campos; K2 a K6 una vez por campo rotando categoría); DT Prima MS/MP (producto × MS × MP); DT de ubicación U1 a U4 (Q31, R-8, Q34; U4 solo mock); PAIRWISE producto × Tipo de Tasa × actividad × tarifarios con techniques.py (6 de 24; valores alternativos del catálogo por definir, P13); BVA exploratorio de longitud de documento contra la app (Q18) |
| REQ-6 | DT | producto → secciones esperadas + negativos con y sin mensaje (captura siempre); exploratorio de continuidad tras el fallo (Q36) |
| REQ-7 | DT | secciones × 7 conceptos; sin validación matemática (Q29) |
| REQ-8 | EP | con número, nulo (con mensaje), vacío (sin mensaje); solo espacios exploratorio P15 |
| REQ-9 | EP | lista de hitos de la fila exitosa (incluye ubicación, sin comentario ni adjunto) y fila con error hasta el punto de fallo; login una vez por ejecución |
| REQ-10 | DT | resultado global G1 a G7 (Éxito, Fallo, Sin datos) + BVA 0/1/N filas; notas y observaciones no cambian el resultado |
| REQ-11 | DT | regla de captura C1 a C5 (O-1): dentro de la app siempre captura y mensaje cuando exista; Excel inválido y framework sin captura; validación que deja completar con captura sin fallo; BVA de timeout |
| REQ-12 | DT | 10 reglas G, R, N, F con alcanzabilidad (regla 9 = fallo registrado; regla 10 = notas/observaciones/mensajes 5.13) |
| REQ-13 | ST | techniques.py states: Inicio → Autenticado → ExcelValido/FinAnticipado/SinDatos; DT del caso 'Excel inválido + credencial inválida' (Q26) |

## Trazabilidad REQ → casos

| REQ | Casos |
|---|---|
| REQ-1 | TC-SCTR-1-001, TC-SCTR-1-002 |
| REQ-2 | TC-SCTR-1-001, TC-SCTR-1-010, TC-SCTR-1-014 |
| REQ-3 | TC-SCTR-1-014, TC-SCTR-1-020, TC-SCTR-1-021, TC-SCTR-1-024, TC-SCTR-1-026, TC-SCTR-1-032, TC-SCTR-1-034, TC-SCTR-1-036 |
| REQ-5 | TC-SCTR-1-014, TC-SCTR-1-020, TC-SCTR-1-021, TC-SCTR-1-024, TC-SCTR-1-026, TC-SCTR-1-032, TC-SCTR-1-034, TC-SCTR-1-036, TC-SCTR-1-037, TC-SCTR-1-048, TC-SCTR-1-131, TC-SCTR-1-134, TC-SCTR-1-137, TC-SCTR-1-155, TC-SCTR-1-156 |
| REQ-7 | TC-SCTR-1-156 |
| REQ-8 | TC-SCTR-1-014, TC-SCTR-1-020, TC-SCTR-1-021, TC-SCTR-1-024, TC-SCTR-1-026, TC-SCTR-1-032, TC-SCTR-1-034, TC-SCTR-1-036, TC-SCTR-1-037, TC-SCTR-1-048, TC-SCTR-1-131, TC-SCTR-1-134, TC-SCTR-1-137, TC-SCTR-1-155, TC-SCTR-1-156 |
| REQ-10 | TC-SCTR-1-002, TC-SCTR-1-010, TC-SCTR-1-024, TC-SCTR-1-037, TC-SCTR-1-048, TC-SCTR-1-155, TC-SCTR-1-156 |
| REQ-11 | TC-SCTR-1-002, TC-SCTR-1-010, TC-SCTR-1-024, TC-SCTR-1-037, TC-SCTR-1-048, TC-SCTR-1-155 |
| REQ-12 | TC-SCTR-1-014, TC-SCTR-1-020, TC-SCTR-1-021, TC-SCTR-1-026, TC-SCTR-1-032, TC-SCTR-1-034, TC-SCTR-1-036, TC-SCTR-1-131, TC-SCTR-1-134, TC-SCTR-1-137, TC-SCTR-1-156 |
| REQ-13 | TC-SCTR-1-002, TC-SCTR-1-010 |

## Índice

| ID | Título | REQ | Técnica | Prioridad | Decisión |
|---|---|---|---|---|---|
| [TC-SCTR-1-001](#tc-sctr-1-001) | Autenticación exitosa antes de leer el Excel | REQ-1, REQ-2 | EP | High | new |
| [TC-SCTR-1-002](#tc-sctr-1-002) | Credencial inválida con mensaje visible: captura del punto de fallo, no se lee el Excel y global Fallo | REQ-1, REQ-10, REQ-11, REQ-13 | EP | High | new |
| [TC-SCTR-1-010](#tc-sctr-1-010) | Excel inválido tras login exitoso: formato incorrecto | REQ-2, REQ-10, REQ-11, REQ-13 | EP | High | new |
| [TC-SCTR-1-014](#tc-sctr-1-014) | Cotización de Ambos Productos con Excel válido por ruta local: se obtiene el número | REQ-2, REQ-3, REQ-5, REQ-8, REQ-12 | EP | High | new |
| [TC-SCTR-1-020](#tc-sctr-1-020) | Selección de producto Salud | REQ-3, REQ-5, REQ-8, REQ-12 | EP | High | new |
| [TC-SCTR-1-021](#tc-sctr-1-021) | Selección de producto Pensión | REQ-3, REQ-5, REQ-8, REQ-12 | EP | High | new |
| [TC-SCTR-1-024](#tc-sctr-1-024) | Producto vacío: celda vacía de campo obligatorio detectada por el framework, sin captura | REQ-3, REQ-5, REQ-8, REQ-10, REQ-11 | EP | High | new |
| [TC-SCTR-1-026](#tc-sctr-1-026) | Archivo con productos mezclados en un mismo Excel | REQ-3, REQ-5, REQ-8, REQ-12 | EP | High | new |
| [TC-SCTR-1-032](#tc-sctr-1-032) | Formulario completo pairwise: Salud, Tipo de Tasa Tasa Flat, tarifarios 2 | REQ-3, REQ-5, REQ-8, REQ-12 | PAIRWISE | Medium | new |
| [TC-SCTR-1-034](#tc-sctr-1-034) | Formulario completo pairwise: Pensión, Tipo de Tasa Tasa Flat, tarifarios 1 | REQ-3, REQ-5, REQ-8, REQ-12 | PAIRWISE | Medium | new |
| [TC-SCTR-1-036](#tc-sctr-1-036) | Formulario completo pairwise: Ambos Productos, Tipo de Tasa Tasa Flat, Tarifario Salud V2 y Tarifario Pensión V1 | REQ-3, REQ-5, REQ-8, REQ-12 | PAIRWISE | Medium | new |
| [TC-SCTR-1-037](#tc-sctr-1-037) | Contratante inexistente [SUPUESTO P6]: fila inválida con captura del punto de fallo | REQ-5, REQ-8, REQ-10, REQ-11 | EP | High | new |
| [TC-SCTR-1-048](#tc-sctr-1-048) | Tarifario inexistente: fila inválida con captura | REQ-5, REQ-8, REQ-10, REQ-11 | EP | Medium | new |
| [TC-SCTR-1-131](#tc-sctr-1-131) | Prima Mínima Propuesta: Salud con Prima MS informada y Prima MP vacía | REQ-5, REQ-8, REQ-12 | DT | High | new |
| [TC-SCTR-1-134](#tc-sctr-1-134) | Prima Mínima Propuesta: Pensión con Prima MS vacía y Prima MP informada | REQ-5, REQ-8, REQ-12 | DT | High | new |
| [TC-SCTR-1-137](#tc-sctr-1-137) | Prima Mínima Propuesta: Ambos Productos con Prima MS informada y Prima MP informada | REQ-5, REQ-8, REQ-12 | DT | High | new |
| [TC-SCTR-1-155](#tc-sctr-1-155) | Tipo Documento DNI (la aplicación acepta solo RUC): fila 1 fallida con captura, la fila 2 se procesa | REQ-5, REQ-8, REQ-10, REQ-11 | EP | Medium | new |
| [TC-SCTR-1-156](#tc-sctr-1-156) | Trabajos en Mina = Si: número de cotización y mensaje de aprobación técnica, Éxito con observación | REQ-5, REQ-7, REQ-8, REQ-10, REQ-12 | DT | High | new |

## Detalle

### TC-SCTR-1-001

**Autenticación exitosa antes de leer el Excel**

- **REQ:** REQ-1, REQ-2 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, autenticacion

```gherkin
  Dado usuario comercial autorizado para cotizar SCTR; credenciales en variables de entorno con los nombres de la configuración técnica del framework (Q25), sin valores en el caso
  Y un Excel válido con 1 fila (Ambos Productos)
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Cuando se inicia la ejecución
  Entonces la autenticación ocurre una sola vez y antes de leer el Excel (REQ-1.1, Q26)
  Y la fila se procesa en la sesión iniciada, sin volver a autenticar
```

| Dato | Valor |
|---|---|
| perfil | autorizado |
| filas | 1 |
| logins_esperados | 1 |
| orden_esperado | autenticación → Excel → filas |

### TC-SCTR-1-002

**Credencial inválida con mensaje visible: captura del punto de fallo, no se lee el Excel y global Fallo**

- **REQ:** REQ-1, REQ-10, REQ-11, REQ-13 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, autenticacion

```gherkin
  Dado perfil de usuario: credencial inválida
  Y un Excel válido con 1 fila entregado por consola
  Y la aplicación muestra un mensaje de error o de acceso
  Cuando se inicia la ejecución e intenta autenticarse
  Entonces la aplicación muestra el mensaje de error de credencial inválida (REQ-1.3)
  Y el reporte registra la causa, el detalle y la captura de pantalla del punto de fallo (O-1: error dentro de la aplicación, haya o no mensaje)
  Y el reporte incluye el mensaje de la aplicación
  Y la ejecución finaliza inmediatamente sin leer el Excel (REQ-13, Q26)
  Y 0 filas procesadas y sin resultados por fila
  Y resultado global Fallo (regla G1)
```

| Dato | Valor |
|---|---|
| perfil | credencial inválida |
| mensaje_visible | Sí |
| excel | válido, 1 fila (no se debe leer) |
| regla_captura | C1 |

### TC-SCTR-1-010

**Excel inválido tras login exitoso: formato incorrecto**

- **REQ:** REQ-2, REQ-10, REQ-11, REQ-13 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, negativo, excel

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y el Excel entregado por consola es inválido: formato incorrecto
  Cuando se lee y valida el Excel
  Entonces la ejecución finaliza inmediatamente, sin procesar ninguna fila (REQ-10.3, REQ-13)
  Y el reporte registra la causa y el detalle del Excel inválido, sin captura (error fuera de la aplicación, regla C3)
  Y resultado global Fallo, sin resultados por fila (regla G2)
```

| Dato | Valor |
|---|---|
| excel | archivo de texto renombrado a sctr-texto.xlsx |
| login | exitoso |
| regla_captura | C3 |
| regla_global | G2 |

### TC-SCTR-1-014

**Cotización de Ambos Productos con Excel válido por ruta local: se obtiene el número**

- **REQ:** REQ-2, REQ-3, REQ-5, REQ-8, REQ-12 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, excel

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y Excel válido con la hoja de cotización y 1 fila (fila base C1, Ambos Productos)
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Y cubre también la selección de Ambos Productos (antes 022), la combinación pairwise Ambos Productos × Tasa Categoria × juego 1 de tarifarios (antes 035) y la obtención del número (antes 061)
  Cuando se entrega la ruta local por consola
  Entonces el Excel se lee después de la autenticación
  Y el producto 'Ambos Productos' y Tipo de Tasa 'Tasa Categoria' quedan seleccionados; el tarifario de cada sección que la aplicación muestre queda con el valor de la fila (REQ-5.2)
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito (REQ-12)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Ambos Productos |
| propuesta_salud | 2.80 |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| entrada | ruta local |
| filas | 1 |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-020

**Selección de producto Salud**

- **REQ:** REQ-3, REQ-5, REQ-8, REQ-12 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, producto

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila válida con producto 'Salud'
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Y datos distintos de 031: Tasa Categoria con el juego 2 de tarifarios (T-31)
  Cuando se selecciona el producto en la aplicación
  Entonces el producto 'Salud' queda seleccionado en el formulario
  Y Tipo de Tasa 'Tasa Categoria' queda seleccionado (REQ-5.2)
  Y no se marca 'Prima Mínima Propuesta' en Salud porque Prima MS y Prima MP están vacías (REQ-5.4)
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito (REQ-12)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Salud |
| propuesta_salud | 2.80 |
| propuesta_pension | (vacía) |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V3 |
| tarifario_salud | TARIFARIO SALUD CANALES V2 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-021

**Selección de producto Pensión**

- **REQ:** REQ-3, REQ-5, REQ-8, REQ-12 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, producto

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila válida con producto 'Pensión'
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Cuando se selecciona el producto en la aplicación
  Entonces el producto 'Pensión' queda seleccionado en el formulario
  Y Tipo de Tasa 'Tasa Categoria' queda seleccionado (REQ-5.2)
  Y no se marca 'Prima Mínima Propuesta' en Pensión porque Prima MS y Prima MP están vacías (REQ-5.4)
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito (REQ-12)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Pensión |
| propuesta_salud | (vacía) |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-024

**Producto vacío: celda vacía de campo obligatorio detectada por el framework, sin captura**

- **REQ:** REQ-3, REQ-5, REQ-8, REQ-10, REQ-11 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, negativo, producto

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y lote de 2 filas: la 1 con la celda de producto vacía y la 2 válida
  Cuando se procesa el lote
  Entonces la fila 1 se registra como inválida y fallida con la causa y el detalle del framework, sin captura (REQ-5.11, regla C3)
  Y la aplicación no se usa para la fila 1
  Y la fila 2 termina en Éxito con un número de cotización no nulo ni vacío (REQ-11.4, REQ-8.1)
  Y resultado global Fallo (REQ-10.2)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (RUC del contratante de prueba de calidad, Q39) |
| oficina_comercial | Lima |
| producto | (vacío) |
| propuesta_salud | 2.80 |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |
| filas | 2 (fila 1 negativa; fila 2 válida de la fila base con Obrero 3 trabajadores / 3600.00 de planilla, para no repetir la fila de 014) |

### TC-SCTR-1-026

**Archivo con productos mezclados en un mismo Excel**

- **REQ:** REQ-3, REQ-5, REQ-8, REQ-12 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, producto

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y Excel con 3 filas: Salud, Pensión y Ambos Productos
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Y cada fila informa la propuesta que corresponde a su producto, con los valores de la fila base; la que no aplica va vacía
  Cuando se procesa el archivo
  Entonces en cada fila se selecciona su producto
  Y cada fila obtiene su número de cotización no nulo ni vacío (REQ-8)
  Y las 3 filas terminan en Éxito
```

| Dato | Valor |
|---|---|
| filas | 3 |
| productos | Salud \| Pensión \| Ambos Productos |
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| propuestas | fila Salud: Propuesta Salud 2.80 y Propuesta Pensión vacía \| fila Pensión: Propuesta Salud vacía y Propuesta Pensión 3.50 \| fila Ambos Productos: 2.80 y 3.50 |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-032

**Formulario completo pairwise: Salud, Tipo de Tasa Tasa Flat, tarifarios 2**

- **REQ:** REQ-3, REQ-5, REQ-8, REQ-12 · **Técnica:** PAIRWISE · **Prioridad:** Medium
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, pairwise

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila válida con contratante existente
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Y combinación generada con techniques.py pairwise (6 de 12, la fila Ambos Productos × Tasa Categoria × juego 1 la cubre 014: producto × Tipo de Tasa × tarifarios; la actividad la completa la aplicación, Q40)
  Cuando se busca al contratante y se completa el formulario con los datos de la fila
  Entonces Productos y Tipo de Tasa quedan con los valores de la fila; el tarifario de cada sección que la aplicación muestre queda con el valor de la fila; Actividad a Realizar y Sub Actividades las completa la aplicación (REQ-5.2, Q40)
  Y el cotizador queda con la cantidad y la planilla de cada categoría
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Salud |
| propuesta_salud | 2.80 |
| propuesta_pension | (vacía) |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Flat |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V3 |
| tarifario_salud | TARIFARIO SALUD CANALES V2 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-034

**Formulario completo pairwise: Pensión, Tipo de Tasa Tasa Flat, tarifarios 1**

- **REQ:** REQ-3, REQ-5, REQ-8, REQ-12 · **Técnica:** PAIRWISE · **Prioridad:** Medium
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, pairwise

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila válida con contratante existente
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Y combinación generada con techniques.py pairwise (6 de 12, la fila Ambos Productos × Tasa Categoria × juego 1 la cubre 014: producto × Tipo de Tasa × tarifarios; la actividad la completa la aplicación, Q40)
  Cuando se busca al contratante y se completa el formulario con los datos de la fila
  Entonces Productos y Tipo de Tasa quedan con los valores de la fila; el tarifario de cada sección que la aplicación muestre queda con el valor de la fila; Actividad a Realizar y Sub Actividades las completa la aplicación (REQ-5.2, Q40)
  Y el cotizador queda con la cantidad y la planilla de cada categoría
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Pensión |
| propuesta_salud | (vacía) |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Flat |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-036

**Formulario completo pairwise: Ambos Productos, Tipo de Tasa Tasa Flat, Tarifario Salud V2 y Tarifario Pensión V1**

- **REQ:** REQ-3, REQ-5, REQ-8, REQ-12 · **Técnica:** PAIRWISE · **Prioridad:** Medium
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, pairwise

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila válida con contratante existente
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Y combinación generada con techniques.py pairwise (6 de 12, la fila Ambos Productos × Tasa Categoria × juego 1 la cubre 014: producto × Tipo de Tasa × tarifarios; la actividad la completa la aplicación, Q40)
  Y por indicación del PO (2026-12-11), TARIFARIO PENSIÓN SCTR 2026 V3 está fallando y no se usa; Pensión usa V1, ya probado en 014, 021 y 026
  Cuando se busca al contratante y se completa el formulario con los datos de la fila
  Entonces Productos y Tipo de Tasa quedan con los valores de la fila; el tarifario de cada sección que la aplicación muestre queda con el valor de la fila; Actividad a Realizar y Sub Actividades las completa la aplicación (REQ-5.2, Q40)
  Y el cotizador queda con la cantidad y la planilla de cada categoría
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Ambos Productos |
| propuesta_salud | 2.80 |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Flat |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 (el PO indica que TARIFARIO PENSIÓN SCTR 2026 V3 está fallando: no se usa) |
| tarifario_salud | TARIFARIO SALUD CANALES V2 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-037

**Contratante inexistente [SUPUESTO P6]: fila inválida con captura del punto de fallo**

- **REQ:** REQ-5, REQ-8, REQ-10, REQ-11 · **Técnica:** EP · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, negativo, contratante

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y lote de 2 filas: la 1 con RUC 20999999990 (sintético, inexistente); la 2 válida
  Cuando se busca al contratante de la fila 1
  Entonces [SUPUESTO P6] la fila 1 se trata como inválida y fallida con la causa (REQ-5.10)
  Y el reporte incluye la captura de pantalla del punto de fallo, haya o no mensaje, y el mensaje de la aplicación cuando exista (O-1)
  Y la fila 2 termina en Éxito con un número de cotización no nulo ni vacío (REQ-11.4, REQ-8.1)
  Y resultado global Fallo (REQ-10.2)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20999999990 (sintético, inexistente; 11 dígitos con dígito verificador válido) |
| oficina_comercial | Lima |
| producto | Ambos Productos |
| propuesta_salud | 2.80 |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |
| filas | 2 (fila 1 negativa; fila 2 válida de la fila base con Obrero 6 trabajadores / 7200.00 de planilla, para no repetir la fila de 014) |

### TC-SCTR-1-048

**Tarifario inexistente: fila inválida con captura**

- **REQ:** REQ-5, REQ-8, REQ-10, REQ-11 · **Técnica:** EP · **Prioridad:** Medium
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, negativo, catalogo

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y lote de 2 filas: la 1 con Tarifario Salud 'TARIFARIO-ZZZ' que no existe en el catálogo vigente; la 2 válida
  Cuando se completa el formulario
  Entonces la fila 1 se registra como inválida y fallida con la causa (REQ-5.10)
  Y el reporte incluye la captura de pantalla del punto de fallo y el mensaje de la aplicación cuando exista (O-1)
  Y la fila 2 termina en Éxito con un número de cotización no nulo ni vacío (REQ-11.4, REQ-8.1)
  Y resultado global Fallo (REQ-10.2)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Ambos Productos |
| propuesta_salud | 2.80 |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO-ZZZ (sintético, inexistente) |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |
| filas | 2 (fila 1 negativa; fila 2 válida de la fila base con Obrero 9 trabajadores / 10800.00 de planilla, para no repetir la fila de 014) |

### TC-SCTR-1-131

**Prima Mínima Propuesta: Salud con Prima MS informada y Prima MP vacía**

- **REQ:** REQ-5, REQ-8, REQ-12 · **Técnica:** DT · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, prima-minima

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila de producto Salud con Prima MS 120.00 y Prima MP (vacía)
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Cuando se completa el formulario
  Entonces se marca 'Prima Mínima Propuesta' de Salud y se ingresa 120.00 (REQ-5.3)
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Salud |
| propuesta_salud | 2.80 |
| propuesta_pension | (vacía) |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | 120.00 |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-134

**Prima Mínima Propuesta: Pensión con Prima MS vacía y Prima MP informada**

- **REQ:** REQ-5, REQ-8, REQ-12 · **Técnica:** DT · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, prima-minima

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila de producto Pensión con Prima MS (vacía) y Prima MP 150.00
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Cuando se completa el formulario
  Entonces se marca 'Prima Mínima Propuesta' de Pensión y se ingresa 150.00 (REQ-5.3)
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Pensión |
| propuesta_salud | (vacía) |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | 150.00 |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-137

**Prima Mínima Propuesta: Ambos Productos con Prima MS informada y Prima MP informada**

- **REQ:** REQ-5, REQ-8, REQ-12 · **Técnica:** DT · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, prima-minima

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila de producto Ambos Productos con Prima MS 120.00 y Prima MP 150.00
  Y la aplicación presenta y habilita Departamento, Provincia y Distrito y los completa según los datos seleccionados (Q16, Q34); no vienen del Excel
  Cuando se completa el formulario
  Entonces se marca 'Prima Mínima Propuesta' de Salud y se ingresa 120.00 (REQ-5.3)
  Y se marca 'Prima Mínima Propuesta' de Pensión y se ingresa 150.00 (REQ-5.3)
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8)
  Y la fila termina en Éxito
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Ambos Productos |
| propuesta_salud | 2.80 |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | 120.00 |
| prima_mp | 150.00 |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |

### TC-SCTR-1-155

**Tipo Documento DNI (la aplicación acepta solo RUC): fila 1 fallida con captura, la fila 2 se procesa**

- **REQ:** REQ-5, REQ-8, REQ-10, REQ-11 · **Técnica:** EP · **Prioridad:** Medium
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, negativo, contratante

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y lote de 2 filas: la 1 con Tipo Documento DNI y Nro Documento 10000001 (sintético); la 2 válida con RUC 20000000006
  Y la aplicación acepta solo RUC actualmente (Q39)
  Cuando se busca al contratante de la fila 1
  Entonces el framework no filtra el tipo de documento: lo envía a la aplicación (REQ-5.1)
  Y la aplicación no acepta el tipo DNI (Q39): la fila 1 es inválida y fallida, con captura del punto de fallo y el mensaje cuando exista; la causa registrada corresponde al tipo de documento no aceptado y no a un contratante inexistente (REQ-5.10, O-1)
  Y si la aplicación aceptara DNI, se registra como hallazgo para el PO (contradice Q39)
  Y la fila 2 termina en Éxito con un número de cotización no nulo ni vacío (REQ-11.4, REQ-8.1)
  Y resultado global Fallo (REQ-10.2)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | DNI (no aceptado por la aplicación) |
| nro_documento | 10000001 (sintético) |
| oficina_comercial | Lima |
| producto | Ambos Productos |
| propuesta_salud | 2.80 |
| propuesta_pension | 3.50 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 1 |
| administrativo_planilla | 1000.00 |
| obrero_trabajadores | 2 |
| obrero_planilla | 2400.00 |
| obrero_alto_riesgo_trabajadores | 1 |
| obrero_alto_riesgo_planilla | 1500.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | (vacía: no se marca, Q45) |
| filas | 2 (fila 1 negativa; fila 2 válida de la fila base con Obrero 10 trabajadores / 12000.00 de planilla, para no repetir la fila de 014) |

### TC-SCTR-1-156

**Trabajos en Mina = Si: número de cotización y mensaje de aprobación técnica, Éxito con observación**

- **REQ:** REQ-5, REQ-7, REQ-8, REQ-10, REQ-12 · **Técnica:** DT · **Prioridad:** High
- **Decisión:** new
- **Etiquetas:** frente-A, e2e, trabajos-mina

```gherkin
  Dado autenticación exitosa al inicio de la ejecución, antes de leer el Excel (Q26)
  Y fila válida de producto Pensión con Trabajos en Mina = 'Si' (Q41, Q45, Q47)
  Y regla M1 de la tabla de Trabajos en Mina de la estrategia (REQ-12.2)
  Cuando se completa el formulario y se procesa la cotización
  Entonces la casilla 'Trabajos en Mina' queda marcada (REQ-5.14)
  Y la aplicación muestra los resultados del cálculo y se capturan (REQ-7, Q46)
  Y se obtiene un número de cotización no nulo ni vacío (REQ-8.2, Q47)
  Y aparece el mensaje de que la transacción queda pendiente de aprobación por el área técnica; basta con que aparezca, sin comparar el texto exacto (REQ-8.2, Q41)
  Y se registran el número y la observación de aprobación técnica (REQ-10.1)
  Y la fila termina en Éxito con observación (REQ-12.2)
```

| Dato | Valor |
|---|---|
| fila_base | C1 sintética |
| tipo_documento | RUC |
| nro_documento | 20000000006 (contratante de prueba del ambiente de calidad, Q39) |
| oficina_comercial | Lima |
| producto | Pensión |
| propuesta_salud | (vacía) |
| propuesta_pension | 4.00 |
| actividad | (no se ingresa: la completa la aplicación, Q40) |
| sub_actividad | (no se ingresa: la completa la aplicación, Q40) |
| tipo_tasa | Tasa Categoria |
| tarifario_pension | TARIFARIO PENSIÓN SCTR 2026 V1 |
| tarifario_salud | TARIFARIO DE SALUD CANALES V1 |
| prima_ms | (vacía) |
| prima_mp | (vacía) |
| administrativo_trabajadores | 2 |
| administrativo_planilla | 3000.00 |
| obrero_trabajadores | 8 |
| obrero_planilla | 12000.00 |
| obrero_alto_riesgo_trabajadores | 4 |
| obrero_alto_riesgo_planilla | 9000.00 |
| ubicacion | la completa la aplicación (Q16); no viene del Excel |
| trabajos_en_mina | Si |

## Casos inactivos

| ID | Título | Motivo |
|---|---|---|
| TC-SCTR-1-003 | Usuario bloqueado con mensaje visible: captura del punto de fallo, no se lee el Excel y global Fallo | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-004 | Usuario bloqueado sin mensaje visible: captura del punto de fallo, no se lee el Excel y global Fallo | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-005 | Usuario sin permisos para cotizar SCTR con mensaje visible: captura del punto de fallo, no se lee el Excel y global Fallo | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-006 | Usuario sin permisos para cotizar SCTR sin mensaje visible: captura del punto de fallo, no se lee el Excel y global Fallo | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-007 | Credenciales ausentes del Excel y del repositorio (inspección estática) | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-008 | Excel inválido tras login exitoso: archivo inexistente | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-009 | Excel inválido tras login exitoso: URL inaccesible | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-011 | Excel inválido tras login exitoso: sin la hoja de cotización requerida | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-012 | Excel inválido tras login exitoso: estructura distinta a la definida | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-013 | Excel inválido tras login exitoso: archivo vacío (0 bytes) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-015 | Excel válido por URL accesible [SUPUESTO P8] | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-016 | Excel válido sin filas de datos: resultado global 'Sin datos' | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-017 | Hoja con una sola fila (límite inferior con datos) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-018 | Mapeo de columnas del Excel a los campos del formulario | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-019 | Nro Documento numérico se interpreta sin notación científica | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-022 | Selección de producto Ambos Productos | Hallazgo T-31 (2026-12-10): misma fila de entrada que TC-SCTR-1-014 (Ambos Productos, Tasa Categoria, juego 1 de tarifarios); se fusiona en 014 para no crear cotizaciones repetidas. |
| TC-SCTR-1-023 | Producto no reconocido: fila inválida detectada por el framework (Q38) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-025 | Exploratorio: producto 'Pension' sin tilde | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-027 | Oficina Comercial y propuesta que corresponde aceptadas (regla P1) | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repetido: Salud con Tasa Flat ya lo cubre TC-SCTR-1-032; solo cambia el valor de la propuesta. |
| TC-SCTR-1-028 | Oficina Comercial vacía: fila inválida detectada por el framework, sin captura | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repite la regla de celda obligatoria vacía (REQ-5.11) que prueba TC-SCTR-1-024. |
| TC-SCTR-1-029 | Oficina Comercial inexistente en el catálogo: fila inválida con captura y mensaje | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Incierto: P30 abierta (Oficina Comercial del Excel o asignada por la app) y no se completa en una sola corrida por la lentitud del ambiente. |
| TC-SCTR-1-030 | Propuesta informada que corresponde, rechazada sin dejar completar: inválida y fallida (regla P3) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-031 | Formulario completo pairwise: Salud, Tipo de Tasa Tasa Categoria, tarifarios 1 | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repetido: Salud, Tasa Categoria, juego 1 es la fila 1 de TC-SCTR-1-026. |
| TC-SCTR-1-033 | Formulario completo pairwise: Pensión, Tipo de Tasa Tasa Categoria, tarifarios 2 | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repetido: Pensión con Tasa Categoria ya lo cubre TC-SCTR-1-021, y el tarifario Pensión V3 lo cubre TC-SCTR-1-036 (posible defecto: Propuesta Pensión deshabilitada con V3). |
| TC-SCTR-1-035 | Formulario completo pairwise: Ambos Productos, Tipo de Tasa Tasa Categoria, tarifarios 1 | Hallazgo T-31 (2026-12-10): misma fila de entrada que TC-SCTR-1-014 (Ambos Productos, Tasa Categoria, juego 1 de tarifarios); se fusiona en 014 para no crear cotizaciones repetidas. |
| TC-SCTR-1-038 | Tipo Documento vacío: fila inválida detectada por el framework, sin captura | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repite la regla de celda obligatoria vacía (REQ-5.11) que prueba TC-SCTR-1-024. |
| TC-SCTR-1-039 | Nro Documento vacío: fila inválida detectada por el framework, sin captura | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repite la regla de celda obligatoria vacía (REQ-5.11) que prueba TC-SCTR-1-024. |
| TC-SCTR-1-040 | Exploratorio BVA: Nro Documento RUC de 8 dígitos frente a la validación de la aplicación | Decisión del QA (2026-12-10, Q39): el RUC tiene solo 11 dígitos y se usa el RUC de prueba 20000000006; no se prueban otras longitudes. |
| TC-SCTR-1-041 | Exploratorio BVA: Nro Documento RUC de 11 dígitos frente a la validación de la aplicación | Decisión del QA (2026-12-10, Q39): el RUC tiene solo 11 dígitos y se usa el RUC de prueba 20000000006; no se prueban otras longitudes. |
| TC-SCTR-1-042 | Exploratorio: respuesta real de la aplicación a cantidad de trabajadores 0 en Administrativo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-043 | Cotizador por categoría: las 3 categorías y los 2 campos aceptados (regla K1, mapeo Q20) | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repetido: misma combinación que TC-SCTR-1-014 (Ambos, Tasa Categoria, juego 1); solo cambian los montos. |
| TC-SCTR-1-044 | Exploratorio: respuesta real de la aplicación a monto de planilla 0.00 en Administrativo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-045 | Exploratorio: respuesta real de la aplicación a cantidad de trabajadores negativa -1 en Obrero | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-046 | Exploratorio: respuesta real de la aplicación a monto de planilla no numérico 'mil' en Obrero | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-047 | Actividad y subactividad incoherentes: fila inválida con captura | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-051 | Secciones visibles para Salud: solo Salud | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-052 | Secciones visibles para Pensión: solo Pensión | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-053 | Secciones visibles para Ambos Productos: solo Salud y Pensión | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-054 | Sobra una sección (Salud muestra también Pensión), con mensaje: fila fallida con captura | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-055 | Falta una sección (Ambos Productos sin Pensión), sin mensaje: fila fallida con captura | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-056 | Resultados: 7 conceptos por sección mostrada con Salud (7 conceptos) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-057 | Resultados: 7 conceptos por sección mostrada con Pensión (7 conceptos) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-058 | Resultados: 7 conceptos por sección mostrada con Ambos Productos (14 conceptos) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-059 | Falta un concepto de resultado (sin IGV): fila fallida con captura | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-061 | Número de cotización válido se obtiene y se almacena | Hallazgo T-31 (2026-12-10): misma fila de entrada que TC-SCTR-1-014 (Ambos Productos, Tasa Categoria, juego 1 de tarifarios); se fusiona en 014 para no crear cotizaciones repetidas. |
| TC-SCTR-1-062 | Cotización generada con número nulo, con mensaje: fila fallida con captura | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-063 | Cotización generada con número vacío, sin mensaje: fila fallida con captura y evidencias previas | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-064 | Exploratorio: número de cotización con solo espacios (P15) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-065 | Evidencias por hito en fila exitosa | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-068 | Login una vez por ejecución con 3 filas: una sola evidencia de login | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-069 | Contenido del reporte: fecha y hora, resultados, datos, número, evidencias y notas | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-070 | Resultado global Éxito con todas las filas exitosas (regla G4) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-071 | Resultado global Fallo con una fila fallida de 3 (regla G6) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-072 | Todas las filas inválidas: resultado global Fallo, no 'Sin datos' (regla G7, Q27) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-074 | Reporte, logs y evidencias no contienen credenciales ni secretos | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-075 | Timeout excedido sin mensaje visible: error técnico con captura y sin reintento | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-076 | Respuesta justo dentro del timeout: no es error | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-077 | Exploratorio: timeout en el límite exacto de la configuración | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-078 | Error funcional mostrado por la aplicación: fila fallida con captura y mensaje | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-079 | Fallo del framework fuera de la aplicación: solo detalle, sin captura | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-080 | Sin reintentos automáticos tras un error | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-081 | Lote mixto: las filas fallidas no detienen el lote ni contaminan la siguiente | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-082 | Transición de estados de la fila: en proceso a Éxito o Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-083 | Condición de éxito regla 1: G=V, R=V, N=V, F=V → Éxito | Hallazgo T-29 (2026-12-10): regla de éxito abstracta, sin datos; en el alcance de solo creación la cubren 014 y 061. |
| TC-SCTR-1-084 | Condición de éxito regla 2: G=V, R=V, N=F, F=V → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-085 | Condición de éxito regla 3: G=V, R=F, N=V, F=V → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-086 | Condición de éxito regla 4: G=V, R=F, N=F, F=V → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-087 | Condición de éxito regla 5: G=F, R=V, N=V, F=V → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-088 | Condición de éxito regla 6: G=F, R=V, N=F, F=V → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-089 | Condición de éxito regla 7: G=F, R=F, N=V, F=V → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-090 | Condición de éxito regla 8: G=F, R=F, N=F, F=V → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-091 | Excel inválido y credencial inválida: falla la autenticación y el Excel no se lee (Q26) | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-092 | Ciclo de la ejecución: autenticado → Excel inválido → fin anticipado | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-093 | Ciclo de la ejecución: autenticación fallida → fin anticipado sin leer el Excel | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-094 | Ciclo de la ejecución feliz: login, Excel válido, filas y reporte | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-095 | Transición inválida: no se lee el Excel ni se procesa una fila antes de autenticar | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-096 | Exploratorio: sesión expirada a mitad del lote (P16) | Decisión del QA (2026-12-10): de autenticación solo se mantienen los básicos 001 y 002; el foco son los casos de cotización. |
| TC-SCTR-1-097 | Exploratorio: lote ampliado y tamaño de evidencias (P2) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-098 | Exploratorio: hoja adicional de Emisión en el Excel se ignora | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-099 | Exploratorio: contratante inexistente, observar el mensaje real de la aplicación (P6) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-101 | Exploratorio BVA: Nro Documento RUC de 10 dígitos frente a la validación de la aplicación | Decisión del QA (2026-12-10, Q39): el RUC tiene solo 11 dígitos y se usa el RUC de prueba 20000000006; no se prueban otras longitudes. |
| TC-SCTR-1-102 | Exploratorio BVA: Nro Documento RUC de 12 dígitos frente a la validación de la aplicación | Decisión del QA (2026-12-10, Q39): el RUC tiene solo 11 dígitos y se usa el RUC de prueba 20000000006; no se prueban otras longitudes. |
| TC-SCTR-1-103 | Nro Documento en celda de texto con ceros iniciales se conserva | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-104 | El framework no exige ni lee columnas de ubicación del Excel | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-105 | Cotizador con cantidad y planilla en cero aceptadas por la aplicación (regla K1, cero) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-106 | Cantidad vacía en Obrero Alto Riesgo aceptada por la aplicación (regla K4, cantidad) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-107 | Planilla de Administrativo con solo espacios: se envía vacía a la aplicación (regla K4, planilla, Q30) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-108 | Exploratorio: regla 2 en la aplicación real (número nulo o vacío) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-109 | Exploratorio: regla 4 en la aplicación real (resultados no visibles) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-110 | Exploratorio: regla 8 en la aplicación real (falla de generación por error funcional) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-111 | Excel por URL vencida [SUPUESTO P8] | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-112 | Recorte de espacios al inicio y al final de los valores del Excel; los internos se conservan | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-114 | Exploratorio: datos personales en evidencias y reporte (P12) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-115 | Validación sobre propuesta informada que deja completar: observación, no es fallo (regla P2, Q35) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-116 | Propuesta que corresponde vacía y aceptada por la aplicación: no es celda vacía del framework (regla P4) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-117 | Propuesta que corresponde vacía con validación que deja completar: observación, no es fallo (regla P5, Q35) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-118 | Propuesta que corresponde vacía, rechazada sin dejar completar, con mensaje: fila fallida (regla P6) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-119 | Propuesta que corresponde vacía, rechazada sin dejar completar, sin mensaje: fila fallida (regla P6) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-120 | Salud con Propuesta Pensión informada que no aplica: no se ingresa y la fila sigue (regla P7) | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Regla del framework (propuesta que no aplica se ignora), no de creación de la cotización; opcional, no prioritario. |
| TC-SCTR-1-121 | Pensión con Propuesta Salud informada que no aplica: no se ingresa y la fila sigue (regla P7) | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Regla del framework (propuesta que no aplica se ignora), no de creación de la cotización; opcional, no prioritario. |
| TC-SCTR-1-122 | Exploratorio: respuesta real de la aplicación a una propuesta que corresponde enviada vacía | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-123 | Cantidad de trabajadores informada en Administrativo con validación que deja completar: no es fallo (regla K2) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-124 | Monto de planilla informada en Obrero con validación que deja completar: no es fallo (regla K2) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-125 | Cantidad de trabajadores informada en Obrero Alto Riesgo rechazada sin dejar completar, con mensaje: fila fallida (regla K3) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-126 | Monto de planilla informada en Administrativo rechazada sin dejar completar, sin mensaje: fila fallida (regla K3) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-127 | Cantidad de trabajadores vacía en Obrero con validación que deja completar: no es fallo (regla K5) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-128 | Monto de planilla vacía en Obrero Alto Riesgo con validación que deja completar: no es fallo (regla K5) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-129 | Cantidad de trabajadores vacía en Administrativo rechazada sin dejar completar, con mensaje: fila fallida (regla K6) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-130 | Monto de planilla vacía en Obrero rechazada sin dejar completar, sin mensaje: fila fallida (regla K6) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-132 | Prima Mínima Propuesta: Salud con Prima MS vacía y Prima MP informada | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Regla del framework (prima del otro producto se ignora), no de creación de la cotización; opcional, no prioritario. |
| TC-SCTR-1-133 | Prima Mínima Propuesta: Salud con Prima MS informada y Prima MP informada | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-135 | Prima Mínima Propuesta: Pensión con Prima MS informada y Prima MP vacía | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Regla del framework (prima del otro producto se ignora), no de creación de la cotización; opcional, no prioritario. |
| TC-SCTR-1-136 | Prima Mínima Propuesta: Pensión con Prima MS informada y Prima MP informada | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-138 | Prima Mínima Propuesta: Ambos Productos con Prima MS informada y Prima MP vacía | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repetido: la combinación de primas ya la cubren TC-SCTR-1-131, 134 y 137. |
| TC-SCTR-1-139 | Prima Mínima Propuesta: Ambos Productos con Prima MS vacía y Prima MP informada | Decisión del QA (2026-12-11, ronda 14): se ejecutan solo los 18 casos prioritarios de la HU. Repetido: la combinación de primas ya la cubren TC-SCTR-1-131, 134 y 137. |
| TC-SCTR-1-140 | Ubicación completada por la aplicación: se valida y se evidencia (regla U1) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-141 | Ubicación no completada y la aplicación no deja continuar, con mensaje: fila fallida (regla U2) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-142 | Ubicación no completada aunque la aplicación deja continuar, sin mensaje: fila fallida sin pasos restantes (regla U3, Q31) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-143 | Campos de ubicación no presentados o no habilitados por la aplicación: fila Fallida, solo en mock (regla U4, Q37, Q34) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-145 | Oficina con solo espacios: celda vacía de campo obligatorio, fila inválida sin captura (Q30) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-146 | Prima MS con solo espacios: celda opcional vacía, no se marca ni invalida la fila (Q30) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-147 | Propuesta Salud con solo espacios en fila de Salud: se envía vacía a la aplicación (Q30, R-7 (a)) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-148 | Fila inválida detectada por la aplicación sin mensaje visible: captura sin mensaje | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-149 | Exploratorio: ¿la fila se interrumpe o continúa tras un fallo de secciones? (Q36) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-150 | Todas las filas Éxito con notas y mensaje de REQ-5.13: resultado global Éxito (regla G5) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-151 | Condición de éxito regla 9: G=V, R=V, N=V, F=F → Fallo | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-152 | Condición de éxito regla 10: G=R=N=F=V con nota u observación → Éxito | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-153 | Timeout excedido con mensaje visible de la aplicación: captura y mensaje | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
| TC-SCTR-1-154 | Ciclo de la ejecución: autenticado → Excel sin filas → 'Sin datos' (no es REQ-13) | Decisión del QA (2026-12-10): los casos de cotización solo validan la creación de cotizaciones con número según el producto y lo ingresado en el Excel; la HU y la spec no cambian. |
