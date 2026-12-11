# language: es
# Cotización SCTR data-driven en el ambiente de calidad (SCTR-1). Cada escenario crea su Excel con la estructura
# de docs/SCTR-General.xlsx (hoja "Cotización", encabezado en la fila 4) y lo entrega al flujo por ruta local.
# Cada ejecución crea cotizaciones reales (Q44): sin reintentos (@retries:0) y en serie (@mode:default).
# Actividad a Realizar y Sub-Actividades no se ingresan: las completa la aplicación (Q40).
# Escenarios @inactivo: casos inactivos por decisión del QA (ronda 14); se conservan pero `npm run test:sctr` los excluye.
@cotizacion-sctr @web @retries:0 @timeout:600000 @mode:default
Característica: Cotización SCTR desde Excel
  Como usuario comercial que utiliza la plataforma digital SCTR
  Quiero cotizar SCTR por cada fila de un Excel
  Para obtener los números de cotización sin ingresar los datos a mano

  @SCTR-1 @TC-SCTR-1-001 @smoke @regresion-min @regresion
  Escenario: Autenticación exitosa antes de leer el Excel
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la autenticación ocurre una sola vez y antes de leer el Excel
    Y la fila 1 se procesa en la sesión iniciada sin volver a autenticar

  # Q42: cualquier credencial inválida sirve; se usa un usuario inexistente (no se bloquea al usuario autorizado).
  @SCTR-1 @TC-SCTR-1-002 @smoke @regresion-min @regresion
  Escenario: Credencial inválida con mensaje visible: captura del punto de fallo, no se lee el Excel y global Fallo
    Dado un usuario inexistente "qa.usuario.inexistente" con contraseña "ClaveInvalida#2026"
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la aplicación muestra el mensaje de error de credencial inválida
    Y el reporte registra la causa, el mensaje de la aplicación y la captura del punto de fallo
    Y la ejecución finaliza sin leer el Excel
    Y no se procesa ninguna fila
    Y el resultado global de la ejecución es "Fallo"

  @SCTR-1 @TC-SCTR-1-014 @regresion-min @regresion
  Escenario: Cotización de Ambos Productos con Excel válido por ruta local: se obtiene el número
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces el Excel se lee después de la autenticación
    Y en la fila 1 el producto "Ambos Productos" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Categoria" queda seleccionado
    Y en la fila 1 cada tarifario mostrado queda con el valor de la fila
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-020 @regresion-min @regresion
  Escenario: Selección de producto Salud
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | (vacía)                        |
      | Productos                       | Salud                          |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V3 |
      | Tarifario Salud                 | TARIFARIO SALUD CANALES V2     |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 el producto "Salud" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Categoria" queda seleccionado
    Y en la fila 1 no se marca Prima Mínima Propuesta en la sección "Salud"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-021 @regresion-min @regresion
  Escenario: Selección de producto Pensión
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | (vacía)                        |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Pensión                        |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 el producto "Pensión" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Categoria" queda seleccionado
    Y en la fila 1 no se marca Prima Mínima Propuesta en la sección "Pensión"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-026 @smoke @regresion-min @regresion
  Escenario: Archivo con productos mezclados en un mismo Excel
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         | Fila 3                         |
      | Tipo Documento                  | RUC                            | RUC                            | RUC                            |
      | Nro Documento                   | 20000000006                    | 20000000006                    | 20000000006                    |
      | Oficina                         | Lima                           | Lima                           | Lima                           |
      | Propuesta Salud                 | 2.80                           | (vacía)                        | 2.80                           |
      | Propuesta Pension               | (vacía)                        | 3.50                           | 3.50                           |
      | Productos                       | Salud                          | Pensión                        | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 2                              | 2                              |
      | Obrero Planilla                 | 2400.00                        | 2400.00                        | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces cada fila selecciona su producto
    Y cada fila obtiene su número de cotización no nulo ni vacío
    Y las 3 filas terminan en "Éxito"

  # ---------- Ola 2 ----------

  @SCTR-1 @TC-SCTR-1-027 @regresion @inactivo
  Escenario: Oficina Comercial y propuesta que corresponde aceptadas (regla P1)
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 3.20                           |
      | Propuesta Pension               | (vacía)                        |
      | Productos                       | Salud                          |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Flat                      |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 la Oficina Comercial "Lima" queda seleccionada
    Y en la fila 1 la "Propuesta Salud" queda ingresada con "3.20"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-043 @regresion @inactivo
  Escenario: Cotizador por categoría: las 3 categorías y los 2 campos aceptados (regla K1, mapeo Q20)
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 5                              |
      | Administrativo Planilla         | 8000.00                        |
      | Obrero Trabajadores             | 10                             |
      | Obrero Planilla                 | 15000.00                       |
      | Obrero Alto Riesgo Trabajadores | 3                              |
      | Obrero Alto Riesgo Planilla     | 6000.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 cada categoría queda con su cantidad de trabajadores y su monto de planilla
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-120 @regresion @inactivo
  Escenario: Salud con Propuesta Pensión informada que no aplica: no se ingresa y la fila sigue (regla P7)
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Salud                          |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 la "Propuesta Pensión" no se ingresa y la fila continúa
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-121 @regresion @inactivo
  Escenario: Pensión con Propuesta Salud informada que no aplica: no se ingresa y la fila sigue (regla P7)
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Pensión                        |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 la "Propuesta Salud" no se ingresa y la fila continúa
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-131 @regresion
  Escenario: Prima Mínima Propuesta: Salud con Prima MS informada y Prima MP vacía
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | (vacía)                        |
      | Productos                       | Salud                          |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | 120.00                         |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 se marca Prima Mínima Propuesta en la sección "Salud" con "120.00"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-132 @regresion @inactivo
  Escenario: Prima Mínima Propuesta: Salud con Prima MS vacía y Prima MP informada
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | (vacía)                        |
      | Productos                       | Salud                          |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | 150.00                         |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 no se marca Prima Mínima Propuesta en la sección "Salud"
    Y en la fila 1 el valor de "Prima MP" se ignora y no se ingresa
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-134 @regresion
  Escenario: Prima Mínima Propuesta: Pensión con Prima MS vacía y Prima MP informada
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | (vacía)                        |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Pensión                        |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | 150.00                         |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 se marca Prima Mínima Propuesta en la sección "Pensión" con "150.00"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-135 @regresion @inactivo
  Escenario: Prima Mínima Propuesta: Pensión con Prima MS informada y Prima MP vacía
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | (vacía)                        |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Pensión                        |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | 120.00                         |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 no se marca Prima Mínima Propuesta en la sección "Pensión"
    Y en la fila 1 el valor de "Prima MS" se ignora y no se ingresa
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-137 @regresion
  Escenario: Prima Mínima Propuesta: Ambos Productos con Prima MS informada y Prima MP informada
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | 120.00                         |
      | Prima MP                        | 150.00                         |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 se marca Prima Mínima Propuesta en la sección "Salud" con "120.00"
    Y en la fila 1 se marca Prima Mínima Propuesta en la sección "Pensión" con "150.00"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  # Q47 / HU v14: con Trabajos en Mina el número de cotización es correcto; se exige número + mensaje de pendiente de aprobación por el área técnica.
  @SCTR-1 @TC-SCTR-1-156 @regresion-min @regresion
  Escenario: Trabajos en Mina = Si: resultados visibles, número de cotización y mensaje de aprobación por técnica, Éxito con observación
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | (vacía)                        |
      | Propuesta Pension               | 4.00                           |
      | Productos                       | Pensión                        |
      | Trabajos en Mina                | Si                             |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 2                              |
      | Administrativo Planilla         | 3000.00                        |
      | Obrero Trabajadores             | 8                              |
      | Obrero Planilla                 | 12000.00                       |
      | Obrero Alto Riesgo Trabajadores | 4                              |
      | Obrero Alto Riesgo Planilla     | 9000.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 la casilla Trabajos en Mina queda marcada
    Y en la fila 1 los resultados del cálculo se muestran y se capturan
    Y en la fila 1 se obtiene el número de cotización y el mensaje de pendiente de aprobación por el área técnica
    Y en la fila 1 se registran el número de cotización y la observación de aprobación por técnica
    Y la fila 1 termina en "Éxito con observación"

  # ---------- Ola 2: negativos de fila (lote de 2 filas: la 1 falla, la 2 válida termina en Éxito; global Fallo, REQ-10.2, REQ-11.4) ----------

  @SCTR-1 @TC-SCTR-1-010 @regresion
  Escenario: Excel con formato incorrecto tras login exitoso: finaliza sin procesar filas, sin captura y global Fallo
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un archivo de texto renombrado a "sctr-texto.xlsx" como Excel de cotización SCTR
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la autenticación ocurre una sola vez antes de intentar leer el Excel
    Y el reporte registra la causa y el detalle del Excel inválido, sin captura
    Y no se procesa ninguna fila
    Y el resultado global de la ejecución es "Fallo"

  @SCTR-1 @TC-SCTR-1-024 @regresion
  Escenario: Producto vacío: la fila 1 la invalida el framework sin captura y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | RUC                            | RUC                            |
      | Nro Documento                   | 20000000006                    | 20000000006                    |
      | Oficina                         | Lima                           | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | (vacía)                        | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 3                              |
      | Obrero Planilla                 | 2400.00                        | 3600.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la fila 1 se registra como inválida por el framework, sin captura y sin usar la aplicación
    Y la causa de la fila 1 menciona "Productos"
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  # R26/P30: la app no preasigna oficina (el combo del broker queda vacío); la celda vacía la detecta el framework antes de usar la app.
  @SCTR-1 @TC-SCTR-1-028 @regresion @inactivo
  Escenario: Oficina Comercial vacía: la fila 1 la invalida el framework sin captura y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | RUC                            | RUC                            |
      | Nro Documento                   | 20000000006                    | 20000000006                    |
      | Oficina                         | (vacía)                        | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | Ambos Productos                | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 4                              |
      | Obrero Planilla                 | 2400.00                        | 4800.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la fila 1 se registra como inválida por el framework, sin captura y sin usar la aplicación
    Y la causa de la fila 1 menciona "Oficina"
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  # R26/P30: la Oficina es un desplegable cerrado (ng-select); la app no ofrece OFICINA-ZZZ y no muestra mensaje. Se adjunta la captura del desplegable abierto.
  @SCTR-1 @TC-SCTR-1-029 @regresion @inactivo
  Escenario: Oficina Comercial inexistente en el catálogo: la fila 1 falla con captura y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | RUC                            | RUC                            |
      | Nro Documento                   | 20000000006                    | 20000000006                    |
      | Oficina                         | OFICINA-ZZZ                    | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | Ambos Productos                | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 5                              |
      | Obrero Planilla                 | 2400.00                        | 6000.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la fila 1 se registra como fallida con la causa y la captura del punto de fallo
    Y la causa de la fila 1 menciona 'Oficina "OFICINA-ZZZ" no aceptado'
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  @SCTR-1 @TC-SCTR-1-037 @regresion
  Escenario: Contratante inexistente [SUPUESTO P6]: la fila 1 falla con captura y mensaje y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | RUC                            | RUC                            |
      | Nro Documento                   | 20999999990                    | 20000000006                    |
      | Oficina                         | Lima                           | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | Ambos Productos                | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 6                              |
      | Obrero Planilla                 | 2400.00                        | 7200.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la fila 1 se registra como fallida con la causa y la captura del punto de fallo
    Y la fila 1 registra el mensaje de la aplicación
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  @SCTR-1 @TC-SCTR-1-038 @regresion @inactivo
  Escenario: Tipo Documento vacío: la fila 1 la invalida el framework sin captura y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | (vacía)                        | RUC                            |
      | Nro Documento                   | 20000000006                    | 20000000006                    |
      | Oficina                         | Lima                           | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | Ambos Productos                | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 7                              |
      | Obrero Planilla                 | 2400.00                        | 8400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la fila 1 se registra como inválida por el framework, sin captura y sin usar la aplicación
    Y la causa de la fila 1 menciona "Tipo Documento"
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  @SCTR-1 @TC-SCTR-1-039 @regresion @inactivo
  Escenario: Nro Documento vacío: la fila 1 la invalida el framework sin captura y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | RUC                            | RUC                            |
      | Nro Documento                   | (vacía)                        | 20000000006                    |
      | Oficina                         | Lima                           | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | Ambos Productos                | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 8                              |
      | Obrero Planilla                 | 2400.00                        | 9600.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la fila 1 se registra como inválida por el framework, sin captura y sin usar la aplicación
    Y la causa de la fila 1 menciona "Nro Documento"
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  # R26/P30: el Tarifario es un desplegable cerrado (select); la app no ofrece TARIFARIO-ZZZ y no muestra mensaje.
  @SCTR-1 @TC-SCTR-1-048 @regresion
  Escenario: Tarifario inexistente: la fila 1 falla con captura y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | RUC                            | RUC                            |
      | Nro Documento                   | 20000000006                    | 20000000006                    |
      | Oficina                         | Lima                           | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | Ambos Productos                | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO-ZZZ                  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 9                              |
      | Obrero Planilla                 | 2400.00                        | 10800.00                       |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces la fila 1 se registra como fallida con la causa y la captura del punto de fallo
    Y la causa de la fila 1 menciona 'Tarifario SALUD "TARIFARIO-ZZZ" no aceptado'
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  # Q39: el desplegable Tipo Documento de la app solo ofrece RUC; el rechazo es la ausencia de DNI en el catálogo.
  @SCTR-1 @TC-SCTR-1-155 @regresion
  Escenario: Tipo Documento DNI (la aplicación acepta solo RUC): la fila 1 falla con captura y la fila 2 termina en Éxito
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         | Fila 2                         |
      | Tipo Documento                  | DNI                            | RUC                            |
      | Nro Documento                   | 10000001                       | 20000000006                    |
      | Oficina                         | Lima                           | Lima                           |
      | Propuesta Salud                 | 2.80                           | 2.80                           |
      | Propuesta Pension               | 3.50                           | 3.50                           |
      | Productos                       | Ambos Productos                | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              | 1                              |
      | Administrativo Planilla         | 1000.00                        | 1000.00                        |
      | Obrero Trabajadores             | 2                              | 10                             |
      | Obrero Planilla                 | 2400.00                        | 12000.00                       |
      | Obrero Alto Riesgo Trabajadores | 1                              | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        | 1500.00                        |
      | Prima MS                        | (vacía)                        | (vacía)                        |
      | Prima MP                        | (vacía)                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces el framework envía el Tipo Documento a la aplicación sin filtrarlo
    Y la fila 1 se registra como fallida con la causa y la captura del punto de fallo
    Y la causa de la fila 1 menciona 'Tipo Documento "DNI" no aceptado'
    Y la causa de la fila 1 no corresponde a un contratante inexistente
    Y la fila 2 obtiene un número de cotización no nulo ni vacío
    Y la fila 2 termina en "Éxito"
    Y el resultado global de la ejecución es "Fallo"

  # ---------- Ola 3: pairwise producto × Tipo de Tasa × juego de tarifarios (juego 1: V1/V1; juego 2: PENSIÓN V3 / SALUD CANALES V2) ----------

  @SCTR-1 @TC-SCTR-1-031 @regresion @inactivo
  Escenario: Formulario completo pairwise: Salud, Tasa Categoria, tarifarios 1
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | (vacía)                        |
      | Productos                       | Salud                          |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 el producto "Salud" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Categoria" queda seleccionado
    Y en la fila 1 cada tarifario mostrado queda con el valor de la fila
    Y en la fila 1 cada categoría queda con su cantidad de trabajadores y su monto de planilla
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-032 @regresion
  Escenario: Formulario completo pairwise: Salud, Tasa Flat, tarifarios 2
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | (vacía)                        |
      | Productos                       | Salud                          |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Flat                      |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V3 |
      | Tarifario Salud                 | TARIFARIO SALUD CANALES V2     |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 el producto "Salud" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Flat" queda seleccionado
    Y en la fila 1 cada tarifario mostrado queda con el valor de la fila
    Y en la fila 1 cada categoría queda con su cantidad de trabajadores y su monto de planilla
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-033 @regresion @inactivo
  Escenario: Formulario completo pairwise: Pensión, Tasa Categoria, tarifarios 2
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | (vacía)                        |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Pensión                        |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V3 |
      | Tarifario Salud                 | TARIFARIO SALUD CANALES V2     |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 el producto "Pensión" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Categoria" queda seleccionado
    Y en la fila 1 cada tarifario mostrado queda con el valor de la fila
    Y en la fila 1 cada categoría queda con su cantidad de trabajadores y su monto de planilla
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-034 @regresion
  Escenario: Formulario completo pairwise: Pensión, Tasa Flat, tarifarios 1
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | (vacía)                        |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Pensión                        |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Flat                      |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 el producto "Pensión" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Flat" queda seleccionado
    Y en la fila 1 cada tarifario mostrado queda con el valor de la fila
    Y en la fila 1 cada categoría queda con su cantidad de trabajadores y su monto de planilla
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-036 @regresion
  Escenario: Formulario completo pairwise: Ambos Productos, Tasa Flat, Tarifario Pensión V1 y Tarifario Salud V2 (V3 está fallando según el PO)
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Flat                      |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO SALUD CANALES V2     |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 el producto "Ambos Productos" queda seleccionado
    Y en la fila 1 el Tipo de Tasa "Tasa Flat" queda seleccionado
    Y en la fila 1 cada tarifario mostrado queda con el valor de la fila
    Y en la fila 1 cada categoría queda con su cantidad de trabajadores y su monto de planilla
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-138 @regresion @inactivo
  Escenario: Prima Mínima Propuesta: Ambos Productos con Prima MS informada y Prima MP vacía
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | 120.00                         |
      | Prima MP                        | (vacía)                        |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 se marca Prima Mínima Propuesta en la sección "Salud" con "120.00"
    Y en la fila 1 no se marca Prima Mínima Propuesta en la sección "Pensión"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"

  @SCTR-1 @TC-SCTR-1-139 @regresion @inactivo
  Escenario: Prima Mínima Propuesta: Ambos Productos con Prima MS vacía y Prima MP informada
    Dado un usuario comercial autorizado para cotizar SCTR
    Y un Excel de cotización SCTR con las filas:
      | Campo                           | Fila 1                         |
      | Tipo Documento                  | RUC                            |
      | Nro Documento                   | 20000000006                    |
      | Oficina                         | Lima                           |
      | Propuesta Salud                 | 2.80                           |
      | Propuesta Pension               | 3.50                           |
      | Productos                       | Ambos Productos                |
      | Trabajos en Mina                | (vacía)                        |
      | Tipo de Tasa                    | Tasa Categoria                 |
      | Tarifario Pension               | TARIFARIO PENSIÓN SCTR 2026 V1 |
      | Tarifario Salud                 | TARIFARIO DE SALUD CANALES V1  |
      | Administrativo Trabajadores     | 1                              |
      | Administrativo Planilla         | 1000.00                        |
      | Obrero Trabajadores             | 2                              |
      | Obrero Planilla                 | 2400.00                        |
      | Obrero Alto Riesgo Trabajadores | 1                              |
      | Obrero Alto Riesgo Planilla     | 1500.00                        |
      | Prima MS                        | (vacía)                        |
      | Prima MP                        | 150.00                         |
    Cuando se inicia la ejecución de la cotización SCTR
    Entonces en la fila 1 no se marca Prima Mínima Propuesta en la sección "Salud"
    Y en la fila 1 se marca Prima Mínima Propuesta en la sección "Pensión" con "150.00"
    Y la fila 1 obtiene un número de cotización no nulo ni vacío
    Y la fila 1 termina en "Éxito"
