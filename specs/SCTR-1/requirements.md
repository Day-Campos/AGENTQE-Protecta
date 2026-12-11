# Requisitos · SCTR-1

## Introducción
Automatización data-driven de la **Cotización SCTR** en el ambiente de calidad: un usuario comercial que utiliza la plataforma SCTR se autentica una única vez por ejecución y, después, se lee y valida un único Excel; por cada fila se busca al contratante, se selecciona la oficina comercial, se ingresan los datos comerciales, se completan los datos de cotización y el cotizador (Salud, Pensión o Ambos Productos), se valida la visualización de los resultados del cálculo, se obtiene y almacena el número de cotización, se capturan evidencias y se genera un reporte de ejecución. Orden del flujo (Q26): 1) autenticación, 2) lectura y validación del Excel, 3) procesamiento de la fila, 4) ingreso de datos, 5) cálculo de primas, 6) validación de resultados, 7) evidencias, 8) registro del resultado de la fila, 9) reporte final. La Emisión SCTR queda fuera (HU independiente, Q12).

Terminología: **fila inválida** = fila con información insuficiente, inconsistente o no válida según las validaciones de la aplicación (incluye contratante inexistente [SUPUESTO]); **fila fallida** = cualquier fila que termina en resultado Fallo (una fila inválida es una fila fallida, pero también lo son las que fallan por sección que no corresponde, ubicación no completada cuando corresponde (aunque la aplicación permita continuar, Q31), cotizador rechazado por la aplicación sin permitir completar la cotización (Q33; es fila fallida, no "inválida y fallida", R-6 (a)), propuesta que corresponde al producto enviada vacía y rechazada por la aplicación sin permitir completar la cotización (R-7 (a)), error funcional, timeout o cotización sin número, incluida la fila con Trabajos en Mina marcado; no es fallida la fila con Trabajos en Mina marcado en la que se muestran el número de cotización, no nulo ni vacío, y el mensaje de aprobación técnica, que es Éxito con observación, REQ-8.2, REQ-12.2, Q47).

Base: HU final `backlog/SCTR-1.md` (fuente de verdad), análisis `history/SCTR-1/v014.analysis.md` (HU v14), respuestas Q1-Q47 (Q47 reemplaza la parte de Q41 sobre el número: con Trabajos en Mina la aplicación sí genera número de cotización y además indica que la transacción queda pendiente de aprobación por el área técnica; Q41 agrega la casilla Trabajos en Mina y la variante Éxito con observación; Q45 fija que la columna Trabajos en Mina se marca con "Si" y que vacía es no marcada; Q46 confirma que en la fila con Trabajos en Mina la aplicación muestra los resultados del cálculo y se capturan como en cualquier fila; Q42 a Q44 son datos de ejecución; Q40 retira Actividad a Realizar y Sub Actividades del Excel; Q39 es un dato del ambiente; Q12 reemplaza lo dicho en Q1/Q2 sobre Emisión; Q16 reemplaza Q4 en la ubicación; Q24 reemplaza Q10/Q15 en comentario y adjunto; Q29 reemplaza Q14; Q31 reemplaza el matiz de Q28 "si eso impide continuar") y decisiones del humano sobre las revisiones de la spec (O1-O7, H-2 a H-4; en v10, O-1 y O-2; en la revisión v11, R-6 (a), R-7 (a) y R-8; la decisión O-1 de v10 reemplaza a la antigua regla de captura H-1).

## Requisitos

### REQ-1 · Autenticación del usuario comercial
**Historia:** Como usuario comercial que utiliza la plataforma digital SCTR quiero autenticarme una única vez por ejecución con usuario y contraseña de un usuario comercial autorizado para cotizar SCTR, en el ambiente de calidad asignado, para iniciar el proceso de cotización.
**EARS:**
- REQ-1.1 (autenticación única): Cuando inicia la ejecución, como primer paso y antes de leer el Excel y de procesar sus filas, el sistema deberá autenticar una única vez al usuario comercial con usuario y contraseña de un usuario autorizado para cotizar SCTR en el ambiente de calidad asignado al proyecto.
- REQ-1.2 (credenciales): El sistema deberá tomar las credenciales de variables de entorno definidas en la configuración técnica del framework (nunca del Excel ni del repositorio).
- REQ-1.3 (credencial inválida): Si la credencial es inválida, entonces el sistema deberá mostrar un mensaje de error.
- REQ-1.4 (usuario bloqueado): Si el usuario está bloqueado, entonces el sistema deberá impedir el acceso.
- REQ-1.5 (usuario sin permisos): Si el usuario no tiene permisos para cotizar SCTR, entonces el sistema deberá restringir el acceso según las reglas del sistema.
- REQ-1.6 (error de autenticación): Si ocurre cualquiera de los casos de REQ-1.3 a REQ-1.5 (error de autenticación que ocurre dentro de la aplicación), entonces el sistema deberá registrarlo en el reporte con el detalle, la captura de pantalla del punto de fallo (haya o no mensaje visible) y el mensaje de error cuando exista (REQ-11), y tratarlo según REQ-13 (el Excel no se llega a leer).

No existe un flujo específico de autenticación ni de gestión de brokers en el alcance.
**Criterios de aceptación**
```gherkin
Escenario: Autenticación exitosa única por ejecución
  Dado un usuario comercial autorizado para cotizar SCTR con usuario y contraseña válidos en el ambiente de calidad
  Cuando inicia la ejecución
  Entonces se autentica una sola vez antes de leer el Excel y de procesar la primera fila, accede a la plataforma y se captura evidencia del inicio de sesión una vez por ejecución

Escenario: Credencial inválida
  Dado un usuario o contraseña inválidos
  Cuando intenta iniciar sesión
  Entonces la aplicación muestra un mensaje de error, se registra en el reporte el detalle, el mensaje y la captura de pantalla del punto de fallo, no se lee el Excel y se aplica REQ-13

Escenario: Usuario bloqueado
  Dado un usuario bloqueado
  Cuando intenta iniciar sesión
  Entonces se impide el acceso, se registra en el reporte el detalle y la captura de pantalla del punto de fallo, haya o no mensaje visible, más el mensaje cuando exista, no se lee el Excel y se aplica REQ-13

Escenario: Usuario sin permisos para cotizar SCTR
  Dado un usuario sin permisos para cotizar SCTR
  Cuando intenta iniciar sesión
  Entonces se restringe el acceso según las reglas del sistema, se registra en el reporte el detalle y la captura de pantalla del punto de fallo, haya o no mensaje visible, más el mensaje cuando exista, no se lee el Excel y se aplica REQ-13
```
**Origen:** HU CA1, CA10 / Q7, Q25, Q26 / decisiones humanas O3, O6, O-1 (v10)

### REQ-2 · Fuente de datos Excel
**Historia:** Como usuario comercial quiero que los datos de cotización se tomen de un único Excel entregado por consola para ejecutar de forma data-driven.
**EARS:** Cuando la autenticación (REQ-1) es exitosa, el sistema deberá leer y validar el Excel cuya ruta o URL se entregó por consola, tomando de la hoja de cotización la configuración y los datos según la estructura documentada en el framework, y eliminar los espacios al inicio y al final de cada valor leído antes de procesarlo; si tras eliminarlos el valor queda vacío, deberá considerarlo celda vacía para validación y procesamiento (Q30). Si el Excel es inválido, se aplicará REQ-13 (la ejecución finaliza sin procesar filas; el inicio de sesión ya ocurrió). Un Excel es inválido cuando el archivo es inaccesible, tiene formato incorrecto, no existe la hoja requerida o su estructura es distinta a la definida. Si el Excel es válido pero no contiene filas de datos, la ejecución finalizará sin procesar registros, con resultado global "Sin datos", y el reporte indicará que no se encontraron filas para procesar (REQ-10).
**Criterios de aceptación**
```gherkin
Escenario: Excel válido por consola
  Dado una autenticación exitosa y una ruta o URL de un Excel válido entregada por consola
  Cuando se lee el Excel
  Entonces se lee la hoja de cotización y se procesa cada fila

Escenario: Espacios al inicio y al final de los valores
  Dado una fila con valores que tienen espacios al inicio o al final
  Cuando se lee el Excel
  Entonces los valores se procesan sin los espacios al inicio ni al final

Escenario: Celda con solo espacios
  Dado una fila con una celda que contiene solo espacios
  Cuando se lee el Excel
  Entonces tras eliminar los espacios el valor queda vacío y se considera celda vacía para validación y procesamiento

Escenario: Excel inválido
  Dado una autenticación exitosa y un Excel inaccesible, con formato incorrecto, sin la hoja requerida o con estructura distinta a la definida
  Cuando se lee el Excel
  Entonces se aplica REQ-13: finaliza la ejecución sin procesar ninguna fila y se registra la causa en el reporte

Escenario: Excel sin filas de datos
  Dado una autenticación exitosa y un Excel válido sin filas de datos
  Cuando se lee el Excel
  Entonces la ejecución finaliza sin procesar registros, el resultado global es "Sin datos" y el reporte indica que no se encontraron filas para procesar
```
**Origen:** HU CA2, CA10 / Q2, Q8, Q13, Q19, Q23, Q26, Q27, Q30 / decisiones humanas H2, O4

### REQ-3 · Tipo de cotización por producto
**Historia:** Como usuario comercial quiero que el campo producto del Excel defina el tipo de cotización para mezclar productos en un mismo archivo.
**EARS:** Cuando se procesa una fila, el sistema deberá seleccionar el producto indicado en el Excel (Salud, Pensión o Ambos Productos), permitiendo filas con productos distintos en un mismo archivo.
**Criterios de aceptación**
```gherkin
Esquema del escenario: Producto por fila
  Dado una fila con producto "<producto>"
  Cuando se selecciona el producto en la aplicación
  Entonces el producto "<producto>" queda seleccionado en el formulario

  Ejemplos:
    | producto        |
    | Salud           |
    | Pensión         |
    | Ambos Productos |

Escenario: Archivo con productos mezclados
  Dado un Excel con filas de Salud, Pensión y Ambos Productos
  Cuando se procesa el archivo
  Entonces en cada fila se selecciona su producto y se validan sus secciones según REQ-6
```
**Origen:** HU CA3 / Q3 / decisión humana H5

### REQ-4 · Selección de oficina comercial e ingreso de datos comerciales
**Historia:** Como usuario comercial quiero que se seleccione la oficina comercial y se ingresen los datos comerciales con los datos del Excel para continuar con la cotización.
**EARS:**
- REQ-4.1 (oficina y datos comerciales): Cuando se procesa una fila, el sistema deberá seleccionar la Oficina Comercial e ingresar, cuando correspondan, Propuesta Salud y Propuesta Pensión con los valores del Excel, respetando las validaciones vigentes de SCTR; si falta la Oficina Comercial o un dato es inconsistente, la fila se tratará como fila inválida (REQ-5). Una Propuesta Salud o Propuesta Pensión vacía en el Excel se envía a la aplicación, igual que la cantidad de trabajadores y el monto de planilla (Q33), porque es la aplicación la que determina si corresponde al producto (Q32): no es "celda vacía de un campo obligatorio" del framework (REQ-5.11). Si la propuesta corresponde al producto según la aplicación y esta la rechaza y no permite completar la cotización, la fila es fallida, con la causa, la captura de pantalla del punto de fallo (haya o no mensaje visible) y el mensaje cuando exista (REQ-11, decisión O-1 v10), y se continúa con la siguiente fila (R-7 (a)).
- REQ-4.2 (cuándo corresponde cada propuesta): El sistema deberá ingresar Propuesta Salud y Propuesta Pensión solo cuando correspondan al producto de la fila, según lo determina la aplicación (Q32).
- REQ-4.3 (propuesta que no aplica al producto): Si llega un valor de Propuesta Salud o Propuesta Pensión para una propuesta que no aplica al producto de la fila, entonces el sistema deberá no ingresar el valor, continuar con la fila y registrar una nota en el reporte (REQ-10); la nota no es un error y no cambia por sí sola el resultado de la fila (REQ-12) (Q32).
**Criterios de aceptación**
```gherkin
Escenario: Oficina comercial y datos comerciales válidos
  Dado una fila del Excel con Oficina Comercial y, cuando correspondan, Propuesta Salud y Propuesta Pensión válidas
  Cuando se procesa el paso de datos comerciales
  Entonces se selecciona la Oficina Comercial, se ingresan las propuestas que correspondan y se captura evidencia con el formulario llenado

Escenario: Datos comerciales incompletos o inconsistentes
  Dado una fila con Oficina Comercial vacía o con un dato comercial inconsistente
  Cuando se procesa el paso de datos comerciales
  Entonces la fila se trata como fila inválida según REQ-5

Escenario: Propuesta que corresponde al producto, vacía y rechazada por la aplicación
  Dado una fila con Propuesta Salud o Propuesta Pensión vacía en el Excel para una propuesta que según la aplicación corresponde al producto
  Cuando se procesa el paso de datos comerciales
  Entonces el framework no la registra como celda vacía de un campo obligatorio y la envía a la aplicación, y si la aplicación la rechaza y no permite completar la cotización, la fila se registra como fallida con la causa, la captura de pantalla del punto de fallo, haya o no mensaje visible, y el mensaje cuando exista, y se continúa con la siguiente fila

Esquema del escenario: Propuesta informada que no aplica al producto
  Dado una fila con producto "<producto>" y "<propuesta>" informada, que según la aplicación no aplica a ese producto [SUPUESTO: correspondencia de los ejemplos]
  Cuando se procesa el paso de datos comerciales
  Entonces el valor de "<propuesta>" no se ingresa, la fila continúa su procesamiento y el reporte registra una nota para la fila indicando que el valor no se ingresó por no aplicar al producto

  Ejemplos:
    | producto | propuesta         |
    | Salud    | Propuesta Pensión |
    | Pensión  | Propuesta Salud   |
```
**Origen:** HU CA4 (datos comerciales), CA8 (hito "Selección de oficina comercial e ingreso de datos comerciales"), CA10 / Q22, Q32, Q33 / decisiones humanas H1, O7, O-1 (v10), R-7 (a)

### REQ-5 · Completar el formulario de cotización
**Historia:** Como usuario comercial quiero que se busque al contratante y se completen los campos obligatorios con los datos del Excel respetando validaciones y catálogos vigentes.
**EARS:**
- REQ-5.1 (contratante): Cuando se procesa una fila, el sistema deberá buscar al contratante por Tipo Documento y Número Documento del Excel, con la longitud válida según el tipo de documento y las validaciones de la aplicación. Nota (Q39, dato del ambiente, no cambia la regla): actualmente la aplicación acepta solo RUC (11 dígitos) y el contratante de prueba en calidad es el RUC 20000000006.
- REQ-5.2 (datos de cotización): Cuando se procesa una fila, el sistema deberá completar con los datos del Excel Productos, Tipo de Tasa (seleccionado en el formulario), Tarifario Pensión y Tarifario Salud. Actividad a Realizar y Sub Actividades no se toman del Excel ni las ingresa el framework: las completa automáticamente la aplicación (Q40) y se capturan como evidencia (REQ-9). No hay regla definida sobre qué ocurre si la aplicación no las completa (ver Preguntas abiertas no bloqueantes).
- REQ-5.3 (Prima Mínima Propuesta informada): Cuando Prima MS (Prima Mínima Salud Propuesta) o Prima MP (Prima Mínima Pensión Propuesta) viene informada para una sección que corresponde al producto de la fila, el sistema deberá marcar la opción "Prima Mínima Propuesta" de esa sección e ingresar el valor.
- REQ-5.4 (Prima Mínima Propuesta vacía): Cuando Prima MS o Prima MP está vacía, el sistema deberá no marcar la opción "Prima Mínima Propuesta" de esa sección ni ingresar valor.
- REQ-5.5 (Prima Mínima Propuesta de sección que no corresponde): Si Prima MS o Prima MP viene informada para una sección que no corresponde al producto de la fila (p. ej. Prima MP en una fila de Salud), entonces el sistema deberá ignorar el valor, continuar con la fila y registrar una nota en el reporte (REQ-10); la nota no es un error y no cambia por sí sola el resultado de la fila (REQ-12).
- REQ-5.6 (cotizador): Cuando se completa el cotizador, el sistema deberá ingresar la cantidad de trabajadores y el monto de planilla de cada categoría (Administrativo, Obrero y Obrero Alto Riesgo) con los datos del Excel, sin validarlos previamente en el framework: los envía a la aplicación y respeta sus validaciones; una cantidad de trabajadores o un monto de planilla vacío se envía a la aplicación y no es "celda vacía de un campo obligatorio" del framework (REQ-5.11) (Q33).
- REQ-5.7 (ubicación): Cuando la aplicación completa Departamento, Provincia y Distrito según la información seleccionada (no se toman del Excel), el sistema deberá validar que queden completados cuando corresponda.
- REQ-5.8 (ubicación no completada): Si Departamento, Provincia o Distrito no se completa cuando corresponde, entonces el sistema deberá registrar la fila como fallida, aunque la aplicación permita continuar con la cotización (Q31), con la captura de pantalla del punto de fallo y el mensaje cuando exista (REQ-11), no ejecutar los pasos restantes de esa fila y continuar con la siguiente fila (R-8).
- REQ-5.9 (validaciones): El sistema deberá respetar las validaciones y catálogos vigentes, entendidos como las validaciones actualmente implementadas en SCTR, sin límites funcionales adicionales.
- REQ-5.10 (fila inválida detectada por la aplicación): Si la aplicación detecta que la información de la fila es insuficiente, inconsistente o no válida (incluye contratante inexistente [SUPUESTO]), entonces el sistema deberá registrar la fila como inválida y fallida (resultado Fallo) en el reporte final con su causa, la captura de pantalla del punto de fallo (haya o no mensaje visible) y el mensaje de error cuando exista (REQ-11), y continuar con la siguiente fila. Para la cantidad de trabajadores y el monto de planilla prevalece REQ-5.12/5.13 (R-6 (a)); para una propuesta que corresponde al producto enviada vacía, REQ-4.1 (R-7 (a)).
- REQ-5.11 (fila inválida detectada fuera de la aplicación): Si el framework detecta un dato inválido antes de usarlo en la aplicación (p. ej. celda vacía de un campo obligatorio, incluida la que queda vacía tras eliminar los espacios al inicio y al final, REQ-2, Q30), entonces el sistema deberá registrar la fila como inválida y fallida en el reporte con la causa y el detalle del framework, sin captura (REQ-11), y continuar con la siguiente fila. Las celdas opcionales vacías (Prima MS, Prima MP, Trabajos en Mina, REQ-5.14, y las Propuestas Salud o Pensión que no correspondan, REQ-4, REQ-5.4) no hacen inválida la fila. La cantidad de trabajadores y el monto de planilla no se validan en el framework: si están vacíos se envían a la aplicación (REQ-5.6, REQ-5.12, Q33). Tampoco Propuesta Salud ni Propuesta Pensión: si están vacías se envían a la aplicación, que determina si corresponden al producto; una propuesta que corresponde y viene vacía no es "celda vacía de un campo obligatorio" de este requisito (REQ-4.1, Q32, R-7 (a)).
- REQ-5.12 (cotizador rechazado por la aplicación): Si la aplicación rechaza la cantidad de trabajadores o el monto de planilla (incluidos los vacíos) y no permite completar la cotización, entonces el sistema deberá registrar la fila como fallida con la causa, la captura de pantalla del punto de fallo (haya o no mensaje visible) y el mensaje de error cuando exista (error dentro de la aplicación, REQ-11, decisión O-1 v10), y continuar con la siguiente fila (Q33). Para la cantidad de trabajadores y el monto de planilla, este requisito prevalece sobre REQ-5.10: la fila rechazada es fallida, no "inválida y fallida" (R-6 (a)).
- REQ-5.13 (validación del cotizador que permite completar): Si la aplicación muestra una validación sobre la cantidad de trabajadores o el monto de planilla pero aun así permite completar la cotización, entonces el sistema deberá registrar el mensaje de validación en el reporte con su captura de pantalla y continuar con la fila; ese registro no es un fallo de la fila y el resultado se determina por REQ-12 (R-6 (a)).
- REQ-5.14 (Trabajos en Mina): Cuando se completa el formulario, si la columna Trabajos en Mina del Excel trae el valor "Si" (marcada), el sistema deberá marcar la casilla Trabajos en Mina del formulario; si la celda está vacía (incluida la que queda vacía tras eliminar los espacios, REQ-2, Q30), se considera no marcada y el sistema deberá no marcar la casilla (Q45). La columna es opcional: vacía no hace inválida la fila (REQ-5.11). No está definido qué hace el framework si la columna trae un valor distinto de "Si" o vacío (P-4); esta spec no fija ninguna regla para ese caso. El efecto sobre el número de cotización y el resultado de la fila se define en REQ-8.2 y REQ-12.2 (Q41, Q46).
**Criterios de aceptación**
```gherkin
Escenario: Formulario completo
  Dado una fila válida del Excel con un contratante existente
  Cuando se busca al contratante y se completa el formulario
  Entonces Productos, Tipo de Tasa, Tarifario Pensión, Tarifario Salud y el cotizador quedan completados con los datos de la fila, Actividad a Realizar y Sub Actividades no se ingresan desde el Excel (las completa la aplicación), y Departamento, Provincia y Distrito quedan completados por la aplicación

Esquema del escenario: Prima Mínima Propuesta opcional en la sección del producto
  Dado una fila con producto "<producto>" y "<columna>" "<valor>"
  Cuando se completa el formulario
  Entonces la opción "Prima Mínima Propuesta" de "<seccion>" <resultado>

  Ejemplos:
    | producto        | columna  | valor     | seccion | resultado                                 |
    | Salud           | Prima MS | informado | Salud   | se marca y se ingresa el valor de la fila |
    | Ambos Productos | Prima MS | informado | Salud   | se marca y se ingresa el valor de la fila |
    | Salud           | Prima MS | vacío     | Salud   | no se marca y no se ingresa valor         |
    | Ambos Productos | Prima MS | vacío     | Salud   | no se marca y no se ingresa valor         |
    | Pensión         | Prima MP | informado | Pensión | se marca y se ingresa el valor de la fila |
    | Ambos Productos | Prima MP | informado | Pensión | se marca y se ingresa el valor de la fila |
    | Pensión         | Prima MP | vacío     | Pensión | no se marca y no se ingresa valor         |
    | Ambos Productos | Prima MP | vacío     | Pensión | no se marca y no se ingresa valor         |

Esquema del escenario: Prima Mínima Propuesta informada para una sección que no corresponde al producto
  Dado una fila con producto "<producto>" y "<columna>" informada
  Cuando se completa el formulario
  Entonces el valor de "<columna>" no se ingresa, la fila continúa su procesamiento y el reporte registra una nota para la fila indicando que el valor se ignoró

  Ejemplos:
    | producto | columna  |
    | Salud    | Prima MP |
    | Pensión  | Prima MS |

Escenario: Cotizador por categoría
  Dado una fila con cantidad de trabajadores y monto de planilla para Administrativo, Obrero y Obrero Alto Riesgo
  Cuando se completa el cotizador
  Entonces cada categoría queda con su cantidad de trabajadores y su monto de planilla de la fila

Escenario: Cantidad o planilla vacía se envía a la aplicación
  Dado una fila con la cantidad de trabajadores o el monto de planilla vacío en una categoría
  Cuando se completa el cotizador
  Entonces el framework no registra la fila como inválida por celda vacía y envía el valor a la aplicación para que aplique sus validaciones

Escenario: Cantidad o planilla rechazada por la aplicación
  Dado una fila con una cantidad de trabajadores o un monto de planilla que la aplicación rechaza
  Cuando la aplicación no permite completar la cotización
  Entonces la fila se registra como fallida con la causa, la captura de pantalla del punto de fallo, haya o no mensaje visible, y el mensaje cuando exista, y se continúa con la siguiente fila

Escenario: Validación de cantidad o planilla que permite completar la cotización
  Dado una fila con una cantidad de trabajadores o un monto de planilla sobre el que la aplicación muestra un mensaje de validación
  Cuando la aplicación aun así permite completar la cotización
  Entonces el mensaje de validación se registra en el reporte con su captura de pantalla, la fila continúa y se marca Éxito si se cumplen las condiciones de REQ-12 (cotización generada, resultados capturados y número obtenido)

Escenario: Ubicación no completada por la aplicación
  Dado una fila en la que corresponde que la aplicación complete Departamento, Provincia y Distrito
  Cuando la aplicación no completa alguno de ellos, aunque permita continuar con la cotización
  Entonces la fila se registra como fallida con la causa, la captura de pantalla del punto de fallo y el mensaje cuando exista, no se ejecutan los pasos restantes de esa fila y se continúa con la siguiente fila

Escenario: Contratante no existe [SUPUESTO]
  Dado una fila con Tipo Documento y Número Documento de un contratante que no existe
  Cuando se busca al contratante
  Entonces la fila se trata como inválida, se registra en el reporte con la causa, la captura de pantalla del punto de fallo y el mensaje de la aplicación cuando exista, y se continúa con la siguiente fila

Esquema del escenario: Fila inválida detectada por la aplicación
  Dado una fila con datos que la aplicación rechaza <mensaje>
  Cuando se procesa
  Entonces se registra la fila en el reporte con la causa y la captura de pantalla del punto de fallo<registro_mensaje>, y se continúa con la siguiente fila

  Ejemplos:
    | mensaje                                         | registro_mensaje |
    | mostrando un mensaje de validación o error      | , más el mensaje |
    | sin mostrar un mensaje visible                  |                  |

Escenario: Fila inválida detectada por el framework fuera de la aplicación
  Dado una fila con una celda vacía de un campo obligatorio detectada por el framework antes de usarla en la aplicación
  Cuando se procesa
  Entonces se registra la fila en el reporte con la causa y el detalle del framework, sin captura, y se continúa con la siguiente fila

Escenario: Celda de un campo obligatorio con solo espacios
  Dado una fila con una celda de un campo obligatorio, distinto de cantidad de trabajadores y monto de planilla, que solo contiene espacios
  Cuando se procesa
  Entonces tras eliminar los espacios se considera celda vacía, la fila se registra como inválida y fallida con la causa y el detalle del framework, sin captura, y se continúa con la siguiente fila

Esquema del escenario: Casilla Trabajos en Mina
  Dado una fila con la columna Trabajos en Mina "<valor>"
  Cuando se completa el formulario
  Entonces la casilla Trabajos en Mina <resultado> y la fila continúa su procesamiento

  Ejemplos:
    | valor                         | resultado   |
    | Si                            | se marca    |
    | vacía                         | no se marca |
    | con solo espacios (vacía, Q30) | no se marca |
```
**Origen:** HU CA4, CA8, CA9, CA10 / Q4, Q15, Q16, Q17, Q18, Q20, Q21, Q28, Q29, Q30, Q31, Q32, Q33, Q39, Q40, Q41, Q45 / decisiones humanas H2, H3, H4, O1, O2, O5, O-1 (v10), O-2 (v10), R-6 (a), R-7 (a), R-8

### REQ-6 · Secciones según producto
**Historia:** Como usuario comercial quiero ver solo las secciones del producto cotizado.
**EARS:** Cuando se selecciona el producto de la fila, el sistema deberá mostrar únicamente las secciones de ese producto (Salud: solo Salud; Pensión: solo Pensión; Ambos Productos: ambas) y la automatización validará que así sea; si las secciones mostradas no corresponden al producto, la fila se registrará como fallida con la captura de pantalla del punto de fallo (haya o no mensaje visible) y el mensaje cuando exista (REQ-11).
**Criterios de aceptación**
```gherkin
Esquema del escenario: Secciones visibles
  Dado una fila con producto "<producto>"
  Cuando se muestra el cotizador
  Entonces las secciones visibles son únicamente "<secciones>"

  Ejemplos:
    | producto        | secciones      |
    | Salud           | Salud          |
    | Pensión         | Pensión        |
    | Ambos Productos | Salud, Pensión |

Escenario: Secciones que no corresponden al producto
  Dado una fila con producto "Salud"
  Cuando la pantalla muestra una sección que no corresponde al producto, o falta una que sí corresponde
  Entonces la fila se registra como fallida con la captura de pantalla del punto de fallo, haya o no mensaje visible, y el mensaje cuando exista
```
**Origen:** HU CA3, CA5, CA10 / Q5 / decisiones humanas H5, O-1 (v10)

### REQ-7 · Resultados del cálculo
**Historia:** Como usuario comercial quiero ver y evidenciar el resultado del cálculo para obtener el precio de la póliza.
**EARS:** Cuando finaliza el cálculo, el sistema deberá validar la generación y visualización, por cada sección mostrada, de Tasa Neta, Propuesta (%), Prima Mensual, Prima Neta, Prima Comercial, IGV y Prima Comercial Total, y capturar evidencia de la pantalla del cotizador donde se visualicen claramente. Esto aplica también a las filas con Trabajos en Mina marcado: la aplicación muestra los resultados del cálculo y se capturan como en cualquier fila (Q46). La validación matemática de las primas está fuera del alcance de esta HU.
**Criterios de aceptación**
```gherkin
Escenario: Visualización de resultados
  Dado un cálculo finalizado para las secciones mostradas
  Cuando se valida el resultado
  Entonces se visualizan los 7 conceptos en cada sección y se captura evidencia
```
**Origen:** HU CA6, CA11 / Q5, Q29, Q46

### REQ-8 · Número de cotización
**Historia:** Como usuario comercial quiero obtener el número de cotización generado para registrarlo, compartir la propuesta y reutilizarlo en búsquedas posteriores.
**EARS:**
- REQ-8.1 (número generado): Cuando el sistema genera la cotización de una fila sin Trabajos en Mina marcado, el sistema deberá validar que el número de cotización no sea nulo ni vacío, capturar evidencia de la pantalla final donde se visualiza y almacenarlo para su uso en búsquedas posteriores; el formato lo define la aplicación y la unicidad es responsabilidad del sistema.
- REQ-8.2 (Trabajos en Mina, número y aprobación técnica): Cuando la fila tiene Trabajos en Mina marcado (REQ-5.14), la aplicación muestra los resultados del cálculo, que se validan y capturan como en cualquier fila (REQ-7, Q46), genera el número de cotización e indica además, en la pantalla final, que la transacción queda pendiente de aprobación por el área técnica (HU CA7, Q47, que reemplaza la parte de Q41 sobre el número; confirmado en calidad con la cotización 400964). El sistema deberá validar que el número de cotización no sea nulo ni vacío y que aparezca el mensaje de aprobación técnica (basta con que aparezca, sin comparar el texto exacto, Q41), capturar evidencia de esa pantalla final y registrar el número junto con la observación de aprobación técnica (REQ-10). En esta fila, la generación de la cotización se prueba con el número, igual que en REQ-8.1. Si falta el número (nulo o vacío) o falta el mensaje de aprobación técnica, la validación no se cumple y la fila es Fallo (REQ-12.2); ambos casos son errores dentro de la aplicación, con la captura del punto de fallo y el mensaje cuando exista (REQ-11, decisión O-1 v10).
**Criterios de aceptación**
```gherkin
Escenario: Número generado
  Dado una cotización generada de una fila sin Trabajos en Mina marcado
  Cuando se obtiene el número de cotización
  Entonces no es nulo ni vacío, se captura evidencia y se almacena

Escenario: Cotización sin número
  Dado una cotización generada sin número de una fila sin Trabajos en Mina marcado
  Cuando se valida
  Entonces la fila se registra como fallida con la captura de pantalla del punto de fallo, haya o no mensaje visible, y el mensaje de error cuando exista, según REQ-9 y REQ-11

Escenario: Trabajos en Mina con número y mensaje de aprobación técnica
  Dado una fila con Trabajos en Mina marcado ("Si" en el Excel)
  Cuando la aplicación genera la cotización
  Entonces se muestran los resultados del cálculo y se capturan según REQ-7, la pantalla final muestra el número de cotización, que no es nulo ni vacío, y un mensaje que indica que la transacción queda pendiente de aprobación por el área técnica (se valida que aparezca, sin comparar el texto exacto), se captura evidencia de esa pantalla final y se registran el número y la observación

Esquema del escenario: Trabajos en Mina sin el resultado esperado en la pantalla final
  Dado una fila con Trabajos en Mina marcado ("Si" en el Excel)
  Cuando la aplicación <situacion>
  Entonces la fila se registra como fallida con la captura de pantalla del punto de fallo, haya o no mensaje visible, y el mensaje de error cuando exista, según REQ-11

  Ejemplos:
    | situacion                                                                        |
    | muestra el mensaje de aprobación técnica y no muestra número de cotización (nulo o vacío) |
    | muestra número de cotización sin el mensaje de aprobación técnica                         |
    | no muestra número de cotización ni el mensaje de aprobación técnica                       |
```
**Origen:** HU CA4, CA7, CA10, CA11 / Q6, Q8, Q41, Q45, Q46, Q47 / decisión humana O-1 (v10)

### REQ-9 · Evidencias del flujo
**Historia:** Como usuario comercial quiero evidencias automáticas del flujo para validar el resultado.
**EARS:** Mientras se ejecuta el flujo, el sistema deberá capturar evidencias con los formularios completamente llenados con los datos ingresados en los hitos: inicio de sesión (una vez por ejecución, no por fila), y por cada fila: búsqueda del contratante, selección de oficina comercial e ingreso de datos comerciales, selección de producto, actividad y subactividad completadas por la aplicación (Q40), ubicación geográfica completada por la aplicación, selección de tarifarios (incluye Tipo de Tasa y Prima Mínima Propuesta [SUPUESTO]), ingreso de trabajadores y planillas, cálculo de primas, validación de resultados, y generación de cotización con obtención del número.
**Criterios de aceptación**
```gherkin
Escenario: Evidencias por hito
  Dado una fila procesada con éxito
  Cuando finaliza la ejecución de la fila
  Entonces existe evidencia de cada hito de la fila con los formularios llenados con los datos ingresados, y la evidencia de inicio de sesión corresponde a la ejecución y se referencia en el reporte

Escenario: Evidencias en fila con error
  Dado una fila que falla en un hito (incluida una sección que no corresponde al producto, REQ-6, o una ubicación no completada cuando corresponde, REQ-5)
  Cuando se registra el error
  Entonces existen las evidencias de los hitos alcanzados y la captura de pantalla del punto de fallo, haya o no mensaje visible, con el mensaje de error cuando exista, según REQ-11
```
**Origen:** HU CA8, CA10 / Q10, Q16, Q24, Q28, Q31, Q40 / decisiones humanas O3, O5, O-1 (v10)

### REQ-10 · Reporte de ejecución
**Historia:** Como usuario comercial quiero un reporte de ejecución para auditar el resultado y compartir la propuesta.
**EARS:**
- REQ-10.1 (contenido del reporte): Cuando finaliza la ejecución, el sistema deberá generar un reporte con fecha y hora de ejecución, resultado de la ejecución (Éxito, Fallo o Sin datos), resultado individual de cada fila procesada (Éxito o Fallo; la fila con Trabajos en Mina marcado, número de cotización y mensaje de aprobación técnica figura como Éxito con observación, REQ-12.2), datos utilizados, número de cotización generado y, en las filas con Trabajos en Mina marcado, además la observación de aprobación técnica junto con el número (REQ-8.2, Q47), evidencias capturadas y, por fila, las notas registradas (p. ej. Prima MS o Prima MP ignorada por corresponder a una sección que no aplica al producto, REQ-5; Propuesta Salud o Propuesta Pensión no ingresada por no aplicar al producto, REQ-4).
- REQ-10.2 (alguna fila falla): Si al menos una fila falla, incluido el caso en que todas las filas resultan inválidas, entonces el sistema deberá registrar el resultado global Fallo, con el motivo registrado para cada fila.
- REQ-10.3 (finalización inmediata): Si la ejecución finaliza por error de autenticación o Excel inválido (REQ-13), entonces el sistema deberá registrar el resultado global Fallo, sin filas procesadas y con la causa del error.
- REQ-10.4 (sin filas de datos): Si el Excel no contiene filas de datos, entonces el sistema deberá registrar el resultado global "Sin datos", indicando que no se encontraron filas para procesar (REQ-2).
- REQ-10.5 (todas exitosas): Cuando se procesó al menos una fila y todas las filas procesadas son Éxito (incluido Éxito con observación, REQ-12.2, que no es una fila con error según HU CA9), el sistema deberá registrar el resultado global Éxito.
**Criterios de aceptación**
```gherkin
Escenario: Reporte generado
  Dado una ejecución finalizada
  Cuando se genera el reporte
  Entonces incluye fecha y hora, resultado de la ejecución, resultado individual Éxito o Fallo de cada fila procesada, datos usados, número de cotización y evidencias

Escenario: Nota por Prima Mínima Propuesta ignorada
  Dado una fila de Salud con Prima MP informada
  Cuando se genera el reporte
  Entonces el reporte incluye para esa fila una nota indicando que se ignoró el valor de Prima MP

Escenario: Nota por propuesta que no aplica al producto
  Dado una fila con un valor de Propuesta Salud o Propuesta Pensión para una propuesta que no aplica al producto según la aplicación
  Cuando se genera el reporte
  Entonces el reporte incluye para esa fila una nota indicando que el valor de esa propuesta no se ingresó, y la nota por sí sola no cambia el resultado de la fila

Escenario: Número y observación de aprobación técnica
  Dado una fila con Trabajos en Mina marcado en la que se mostraron el número de cotización y el mensaje de aprobación técnica
  Cuando se genera el reporte
  Entonces el reporte registra para esa fila el número de cotización junto con la observación de aprobación técnica y el resultado Éxito con observación

Escenario: Resultado global con alguna fila fallida
  Dado una ejecución con al menos una fila en Fallo
  Cuando se genera el reporte
  Entonces el resultado global es Fallo

Escenario: Todas las filas inválidas
  Dado un Excel con filas en el que todas resultan inválidas
  Cuando se genera el reporte
  Entonces el resultado global es Fallo y se registra el motivo de cada fila

Escenario: Resultado global sin filas procesadas por finalización inmediata
  Dado una ejecución finalizada por REQ-13
  Cuando se genera el reporte
  Entonces el resultado global es Fallo, no hay resultados por fila y se registra la causa del error

Escenario: Excel sin filas de datos
  Dado un Excel válido sin filas de datos
  Cuando se genera el reporte
  Entonces el resultado global es "Sin datos", no hay resultados por fila y el reporte indica que no se encontraron filas para procesar
```
**Origen:** HU CA4, CA7, CA9, CA10, CA11 / Q10, Q19, Q27, Q32, Q41, Q47 / decisiones humanas H7, O4, O-2 (v10)

### REQ-11 · Manejo de errores
**Historia:** Como usuario comercial quiero que los errores se registren sin detener el lote para diagnosticar fallas.
**EARS:**
- REQ-11.1 (error dentro de la aplicación): Cuando ocurre un error dentro de la aplicación, el sistema deberá registrarlo en el reporte con la captura de pantalla del punto de fallo, haya o no mensaje visible, y con el mensaje de error cuando exista.
- REQ-11.2 (error fuera de la aplicación): Cuando el error es un Excel inválido o un fallo del framework ocurrido fuera de la aplicación (p. ej. celda vacía de un campo obligatorio detectada antes de usarla en la aplicación, incluida la que queda vacía tras eliminar los espacios, Q30), el sistema deberá registrar el detalle en el reporte, sin captura. Las celdas opcionales vacías (Prima MS, Prima MP, Trabajos en Mina, REQ-5.14, y Propuestas que no correspondan) no son error. La cantidad de trabajadores y el monto de planilla vacíos no son celda vacía del framework: se envían a la aplicación y, si esta los rechaza y no permite completar la cotización, es un error dentro de la aplicación (REQ-11.1, REQ-5.12, Q33). Lo mismo aplica a Propuesta Salud o Propuesta Pensión vacías (REQ-4.1, R-7 (a)).
- REQ-11.3 (sin reintentos): Si ocurre un error, entonces el sistema deberá no reintentarlo automáticamente.
- REQ-11.4 (lote continúa): Si una fila termina con error, entonces el sistema deberá continuar con la siguiente fila sin detener el lote.
- REQ-11.5 (timeout): Si se excede el tiempo de espera configurado en el framework, entonces el sistema deberá registrar un error técnico (con captura, REQ-11.1).
- REQ-11.6 (error funcional, sin número o sin mensaje de aprobación técnica): Si ocurre un error funcional durante la cotización, la cotización no tiene número (también en la fila con Trabajos en Mina marcado, REQ-8.2, Q47) o, en la fila con Trabajos en Mina marcado, no aparece el mensaje de aprobación técnica (REQ-8.2), entonces el sistema deberá registrar la fila como fallida (con captura, REQ-11.1).
- REQ-11.7 (finalización): Si falla la autenticación o el Excel es inválido, entonces el sistema deberá finalizar la ejecución según REQ-13; una fila inválida se registra y continúa (REQ-5).
- REQ-11.8 (configuración): El sistema deberá permitir configurar el tiempo de espera (timeout) desde el framework.

**Regla de captura (situación → captura del punto de fallo):**

| Situación | Dónde ocurre | Captura | Mensaje en el reporte | REQ |
|---|---|---|---|---|
| Credencial inválida | Aplicación | Sí | Sí (mensaje de error de la aplicación) | 1, 13 |
| Usuario bloqueado, con o sin mensaje visible | Aplicación | Sí | Cuando exista | 1, 13 |
| Usuario sin permisos para cotizar SCTR, con o sin mensaje visible | Aplicación | Sí | Cuando exista | 1, 13 |
| Excel inválido (inaccesible, formato incorrecto, sin hoja requerida, estructura distinta), aunque el login ya ocurrió | Fuera de la aplicación (lectura del archivo) | No (solo detalle) | Detalle de la causa | 2, 13 |
| Excel válido sin filas de datos ("Sin datos") | No es error | No aplica | Indica que no se encontraron filas para procesar | 2, 10 |
| Fila inválida detectada por la aplicación (incluye contratante inexistente [SUPUESTO]), con o sin mensaje visible | Aplicación | Sí | Cuando exista | 4, 5 |
| Fila inválida detectada por el framework antes de usar la aplicación (p. ej. celda vacía de un campo obligatorio, incluida la que queda vacía tras eliminar los espacios, Q30; las celdas opcionales vacías, Prima MS, Prima MP, Trabajos en Mina (REQ-5.14) y Propuestas que no correspondan, no la hacen inválida; la cantidad de trabajadores, el monto de planilla y las Propuestas Salud o Pensión vacíos tampoco: se envían a la aplicación, Q33, R-7 (a)) | Fuera de la aplicación | No (solo detalle) | Detalle del framework | 2, 5 |
| Otro fallo del framework ocurrido fuera de la aplicación | Fuera de la aplicación | No (solo detalle) | Detalle del framework | 11 |
| Secciones que no corresponden al producto | Aplicación | Sí | Cuando exista | 6 |
| Ubicación (Departamento, Provincia o Distrito) no completada cuando corresponde, aunque la aplicación permita continuar (Q31) | Aplicación | Sí | Cuando exista | 5 |
| Cantidad de trabajadores o monto de planilla (incluidos vacíos) rechazados por la aplicación, que no permite completar la cotización (Q33); fila fallida, prevalece sobre la fila inválida (R-6 (a)) | Aplicación | Sí | Cuando exista | 5 |
| Validación de la aplicación sobre cantidad de trabajadores o monto de planilla que aun así permite completar la cotización (R-6 (a)) | No es fallo de la fila (resultado según REQ-12) | Sí | Sí (mensaje de validación) | 5, 12 |
| Propuesta Salud / Propuesta Pensión que corresponde al producto según la aplicación, vacía en el Excel, enviada y rechazada por la aplicación, que no permite completar la cotización (R-7 (a)) | Aplicación | Sí | Cuando exista | 4, 5 |
| Timeout (error técnico) | Aplicación | Sí | Cuando exista | 11 |
| Error funcional durante la cotización | Aplicación | Sí | Cuando exista | 11 |
| Cotización sin número | Aplicación | Sí | Cuando exista | 8 |
| Trabajos en Mina marcado sin número de cotización (nulo o vacío), con o sin mensaje de aprobación técnica (HU CA7, Q47) | Aplicación | Sí | Cuando exista | 5, 8, 12 |
| Trabajos en Mina marcado con número de cotización y sin mensaje de aprobación técnica (HU CA7, Q47) | Aplicación | Sí | Cuando exista | 8, 12 |
| Trabajos en Mina marcado con resultados del cálculo capturados, número de cotización no nulo ni vacío y mensaje de aprobación técnica (Q46, Q47) | No es error (Éxito con observación, REQ-12.2) | No aplica (se capturan los resultados, REQ-7, y la pantalla final como evidencia, REQ-8.2) | Número y observación | 7, 8, 10, 12 |
| Prima MS / Prima MP informada para una sección que no corresponde al producto | No es error | No aplica (la fila continúa) | Nota en el reporte | 5, 10 |
| Propuesta Salud / Propuesta Pensión informada para una propuesta que no aplica al producto (Q32) | No es error | No aplica (la fila continúa) | Nota en el reporte | 4, 10 |
**Criterios de aceptación**
```gherkin
Escenario: Timeout
  Dado una fila en proceso
  Cuando se excede el timeout configurado en el framework
  Entonces se registra un error técnico con la captura de pantalla del punto de fallo y el mensaje cuando exista, sin reintento

Escenario: Error funcional
  Dado un error funcional durante la cotización
  Cuando ocurre
  Entonces la fila se registra como fallida con la captura de pantalla del punto de fallo y el mensaje de error de la aplicación cuando exista

Escenario: Mensaje de validación visible
  Dado una fila en proceso
  Cuando la aplicación muestra un mensaje de validación o de error
  Entonces se registra en el reporte con la captura de pantalla del punto de fallo y el mensaje

Escenario: Error dentro de la aplicación sin mensaje visible
  Dado una fila en proceso
  Cuando ocurre un error dentro de la aplicación sin mensaje visible
  Entonces se registra en el reporte con el detalle y la captura de pantalla del punto de fallo

Escenario: Error en la lectura del archivo (Excel inválido)
  Dado una autenticación exitosa y un Excel inválido
  Cuando se registra el error
  Entonces el reporte contiene el detalle de la causa y no se captura pantalla

Esquema del escenario: Error de autenticación
  Dado <caso> <visibilidad>
  Cuando se registra el error
  Entonces el reporte contiene el detalle y la captura de pantalla del punto de fallo<registro_mensaje>

  Ejemplos:
    | caso                                      | visibilidad                  | registro_mensaje |
    | una credencial inválida                   | con mensaje de error visible | , más el mensaje |
    | un usuario bloqueado                      | con mensaje visible          | , más el mensaje |
    | un usuario bloqueado                      | sin mensaje visible          |                  |
    | un usuario sin permisos para cotizar SCTR | con mensaje visible          | , más el mensaje |
    | un usuario sin permisos para cotizar SCTR | sin mensaje visible          |                  |

Escenario: Fallo del framework fuera de la aplicación
  Dado un fallo del framework ocurrido fuera de la aplicación (p. ej. celda vacía de un campo obligatorio detectada antes de usarla en la aplicación)
  Cuando se registra el error
  Entonces el reporte contiene el detalle de la causa y no se captura pantalla

Escenario: Lote continúa
  Dado una fila con error en un lote
  Cuando se registra el error
  Entonces se procesa la siguiente fila
```
**Origen:** HU CA7, CA10 / Q8, Q26, Q30, Q31, Q32, Q33, Q41, Q45, Q46, Q47 / decisiones humanas H4, O5, O-1 (v10), R-6 (a), R-7 (a)

### REQ-12 · Condición de éxito
**Historia:** Como usuario comercial quiero un criterio único de éxito por fila.
**EARS:**
- REQ-12.1 (regla general): Cuando se evalúa una fila sin Trabajos en Mina marcado, el sistema deberá marcarla Éxito solo si se validaron la generación de la cotización, la captura de los resultados y la obtención del número de cotización, sin fallos registrados en la fila (p. ej. ubicación no completada, REQ-5.8); en caso contrario, Fallo. Un mensaje de validación registrado según REQ-5.13 no es un fallo (R-6 (a), R-8). El resultado global se deriva de los resultados por fila según REQ-10 (Éxito, Fallo o Sin datos).
- REQ-12.2 (Trabajos en Mina, Éxito con observación): Cuando se evalúa una fila con Trabajos en Mina marcado (REQ-5.14), el sistema deberá marcarla Éxito con observación solo si se validaron todas estas condiciones, sin fallos registrados en la fila: la generación de la cotización (en esta fila se prueba con el número, igual que en REQ-8.1), la captura de los resultados del cálculo (la aplicación los muestra y se capturan como en cualquier fila, REQ-7, Q46), que el número de cotización no sea nulo ni vacío y que el mensaje de aprobación técnica esté visible (REQ-8.2); se registran el número y la observación (REQ-10.1). En caso contrario, Fallo, con la captura del punto de fallo (O-1 v10) cuando falta el número o falta el mensaje (REQ-11.6); también es Fallo si no se muestran o no se capturan los resultados del cálculo. Éxito con observación cuenta como Éxito para el resultado global (REQ-10.5) (Q41, Q46, Q47).
**Criterios de aceptación**
```gherkin
Escenario: Fila exitosa
  Dado una fila sin Trabajos en Mina marcado con cotización generada, resultados capturados y número obtenido, sin fallos registrados en la fila
  Cuando se evalúa
  Entonces se marca Éxito

Escenario: Fila no exitosa
  Dado una fila a la que le falta alguna de las tres condiciones o que tiene un fallo registrado
  Cuando se evalúa
  Entonces se marca Fallo

Escenario: Fila con Trabajos en Mina exitosa con observación
  Dado una fila con Trabajos en Mina marcado en la que la aplicación mostró los resultados del cálculo, que se capturaron, generó la cotización y mostró en la pantalla final el número de cotización, no nulo ni vacío, y el mensaje de aprobación técnica, sin fallos registrados en la fila
  Cuando se evalúa
  Entonces se marca Éxito con observación y se registran el número y la observación

Esquema del escenario: Fila con Trabajos en Mina no exitosa
  Dado una fila con Trabajos en Mina marcado en la que <condicion>
  Cuando se evalúa
  Entonces se marca Fallo

  Ejemplos:
    | condicion                                                        |
    | no aparece el mensaje de aprobación técnica                      |
    | el número de cotización es nulo o vacío, con o sin el mensaje    |
    | no se muestran o no se capturan los resultados del cálculo       |
    | hay un fallo registrado en la fila (p. ej. ubicación no completada) |
```
**Origen:** HU CA7, CA9, CA11 / Q27, Q31, Q33, Q41, Q46, Q47 / decisiones humanas H7, R-6 (a), R-8

### REQ-13 · Finalización inmediata por error de autenticación o Excel inválido
**Historia:** Como usuario comercial quiero que la ejecución se detenga de inmediato cuando no se puede autenticar o leer el Excel, para no procesar filas sin una base válida.
**EARS:** Si la autenticación falla (REQ-1), el sistema deberá finalizar la ejecución inmediatamente sin leer el Excel; si, tras una autenticación exitosa, el Excel es inválido (REQ-2), deberá finalizar la ejecución inmediatamente. En ambos casos no se procesa ninguna fila, el resultado global es Fallo y se registra la causa del error en el reporte (el error de autenticación, que ocurre dentro de la aplicación, con la captura de pantalla del punto de fallo haya o no mensaje visible y el mensaje cuando exista; el Excel inválido, sin captura; REQ-11). El Excel válido sin filas de datos no es un error de este requisito: finaliza con resultado "Sin datos" (REQ-2, REQ-10).
**Criterios de aceptación**
```gherkin
Escenario: Error de autenticación
  Dado una credencial inválida, un usuario bloqueado o un usuario sin permisos para cotizar SCTR
  Cuando falla la autenticación
  Entonces la ejecución finaliza inmediatamente sin leer el Excel, no se procesa ninguna fila, el resultado global es Fallo y el reporte registra la causa, el detalle y la captura de pantalla del punto de fallo, más el mensaje cuando exista (REQ-11)

Escenario: Excel inválido tras autenticación exitosa
  Dado una autenticación exitosa y un Excel inaccesible, con formato incorrecto, sin la hoja requerida o con estructura distinta a la definida
  Cuando se lee el Excel
  Entonces la ejecución finaliza inmediatamente, no se procesa ninguna fila, el resultado global es Fallo y el reporte registra la causa sin captura
```
**Origen:** HU CA10 / Q26 / decisiones humanas O4, O-1 (v10)

## Requisitos no funcionales
- Credenciales (de un usuario comercial autorizado para cotizar SCTR) y configuración de ambiente solo por variables de entorno / `.env.<ENV>`, cuyos nombres se definen y documentan en la configuración técnica del framework; nunca en el Excel, reportes, logs ni repositorio (Q7, Q25).
- Datos de prueba autorizados para ambientes no productivos; si hay información sensible, cumplir lineamientos de protección de datos (Q11).
- Sin máximo de filas ni tiempo de ejecución definidos; los fijará negocio/equipo tras las pruebas (Q9). Sin límites funcionales adicionales de cantidad de trabajadores, monto de planilla ni longitud de documento: rigen las validaciones de la aplicación (Q17, Q18).
- Formato, ubicación y retención de reportes y evidencias se definen en la implementación del framework (Q10).

## Fuera de alcance
Emisión SCTR (HU independiente, Q12), registro de comentario y adjunto de archivo (Q24), validación matemática de las primas calculadas (Q29), renovaciones, inclusiones, exclusiones, anulaciones, modificaciones posteriores a la emisión, reintentos automáticos.

## Supuestos
- [SUPUESTO] La evidencia de inicio de sesión se asocia a la ejecución y se referencia en el reporte, también cuando la ejecución finaliza por Excel inválido o "Sin datos" (la una vez por ejecución es decisión O3/HU, no supuesto).
- [SUPUESTO] Si el contratante no existe, la fila se trata como inválida (REQ-5): se registra con captura del punto de fallo, por ocurrir dentro de la aplicación (O-1 v10), y se continúa (O2; la HU no define este caso).
- [SUPUESTO] La correspondencia concreta producto → propuesta usada en los ejemplos de REQ-4 (Salud: Propuesta Salud; Pensión: Propuesta Pensión; Ambos Productos: ambas) se infiere por analogía con las secciones de REQ-6; quien lo determina es la aplicación (Q32), y si difiere manda la aplicación.
- [SUPUESTO] "Excel sin filas de datos" significa que la hoja de cotización no tiene filas debajo del encabezado (Q19, Q27).
- [SUPUESTO] La estructura exacta del Excel (hojas, columnas, tipos) se toma de la documentación del framework (Q13); no se inventan columnas más allá de las nombradas en la HU (p. ej. Prima MS, Prima MP, Trabajos en Mina).
- [SUPUESTO] El almacenamiento del número de cotización es el propio reporte de ejecución (y un registro por fila en el resultado); el mecanismo concreto se decide en la implementación (Q6, Q10).
- [SUPUESTO] No se produce `api.yaml`, `screens.md` ni `wireframes.html`: la HU no expone ni consume servicios propios ni define pantallas nuevas (solo automatiza la UI existente).
- [SUPUESTO] Tipo de Tasa y Prima Mínima Propuesta se completan junto a los tarifarios y su evidencia va en el hito "Selección de tarifarios" de REQ-9; el orden real de los pasos lo dicta la aplicación (la HU CA4 lista Tipo de Tasa entre los datos de cotización y CA8 no tiene un hito propio para ninguno de los dos).
- [SUPUESTO] Componentes funcionales provisionales: `Autenticación`, `Cotizador SCTR`, `Lectura de datos (Excel)`, `Evidencias y reporte` (la HU tiene Components vacío en Jira; etiqueta `comp-cotizador-sctr`).

## Preguntas abiertas no bloqueantes
- P-1 (derivada de Q40, análisis v12): ¿debe el framework validar que la aplicación complete Actividad a Realizar y Sub Actividades, como hace con la ubicación (REQ-5.8)? No está definido: por ahora solo se capturan como evidencia (REQ-9) y no se aplica ninguna regla de fallo de fila por ese motivo.
- P-4 (derivada de Q45, revisión v13): ¿qué debe hacer el framework si la columna Trabajos en Mina trae un valor distinto de "Si" o vacío (p. ej. "No", "X" o "SI" en otra combinación de mayúsculas)? Q45 solo define "Si" (marcada) y vacía (no marcada). Esta spec no fija ninguna regla para otros valores (REQ-5.14).

## Preguntas resueltas
- P-2 (derivada de Q41, análisis v13), resuelta con Q45: la columna Trabajos en Mina se marca con "Si"; vacía se considera no marcada (REQ-5.14). El tratamiento de otros valores queda en P-4.
- P-3 (derivada de Q41, análisis v13), resuelta con Q46: en una fila con Trabajos en Mina marcado la aplicación sí muestra los resultados del cálculo y se capturan como en cualquier fila; la única diferencia es que en la pantalla final, en lugar del número, aparece el mensaje de aprobación por técnica (REQ-7, REQ-8.2, REQ-12.2). La parte "en lugar del número" queda reemplazada por Q47 (ver Respuestas v14).

## Decisiones del humano incorporadas
- H1 oficina comercial y datos comerciales (REQ-4); H2 definición de Excel inválido y fila inválida (REQ-2, REQ-5); H3 reporte de fila inválida con evidencia y mensaje (REQ-5); H4 validaciones = las implementadas en SCTR, mensajes los de la aplicación, timeout configurable en el framework (REQ-5, REQ-11); H5 producto y secciones verificables con caso de error (REQ-3, REQ-6); H6 trazabilidad completa en tasks.md; H7 resultado por fila y global como requisito (REQ-10, REQ-12).
- La autenticación (CA1) se mantiene en la HU y se restaura como REQ-1.
- Revisión de spec: O3 login único por ejecución (REQ-1, REQ-9); O5 capturas para errores dentro de la aplicación y mensajes visibles, errores fuera de la aplicación con detalle en el reporte (REQ-5, REQ-9, REQ-11); O4 finalización inmediata (REQ-13, REQ-2, REQ-10); O6 actor Usuario Comercial (todos los REQ); O1 y O2 en REQ-5; O7 en REQ-4 y tasks.md.
- Revisión de spec previa (etiquetas de revisión, distintas de las decisiones H1-H7): la regla de captura H-1 ("captura siempre que haya mensaje visible") queda REEMPLAZADA por la decisión O-1 de v10. H-2: Excel inválido (error en la lectura del archivo, fuera de la aplicación) vs error de autenticación dentro de la aplicación (REQ-1, REQ-11, REQ-13). H-3: la cotización sin número exige captura del punto de fallo y mensaje (REQ-8). H-4: terminología fila inválida y fila fallida definida en la Introducción.
- Respuestas del PO v9: Q26 orden autenticación → Excel → filas (REQ-1, REQ-2, REQ-13); Q24 comentario y adjunto fuera de alcance; Q16/Q28 ubicación completada por la aplicación y validada (REQ-5, REQ-9); Q19/Q27 "Sin datos" y todas inválidas = Fallo (REQ-2, REQ-10, REQ-12); Q23 recorte de espacios (REQ-2); Q20 cotizador por categoría, Q29 Tipo de Tasa y Prima MS/MP (REQ-5); Q22 datos comerciales (REQ-4); Q29 sin validación matemática (REQ-7); Q17/Q18/Q25 en NFR.
- Decisión O-1 de v10 (opción a, humano; REEMPLAZA a H-1): todo error que ocurre DENTRO de la aplicación lleva captura de pantalla del punto de fallo, haya o no mensaje visible, más el mensaje de error cuando exista. Incluye autenticación (credencial inválida, usuario bloqueado, usuario sin permisos, con o sin mensaje), timeout, secciones que no corresponden al producto, ubicación no completada, cotización sin número y filas inválidas detectadas por la aplicación. Sin captura (solo detalle en el reporte) únicamente: Excel inválido y fallos del framework ocurridos fuera de la aplicación (p. ej. celda vacía de un campo obligatorio detectada antes de usar la aplicación). Tabla de situaciones en REQ-11 (REQ-1, REQ-5, REQ-6, REQ-8, REQ-9, REQ-11, REQ-13).
- Decisión O-2 de v10 (opción a, humano; reemplaza el antiguo supuesto sobre Prima MS/MP): si Prima MS o Prima MP viene informada para una sección que no corresponde al producto de la fila, el valor se ignora, la fila continúa y se registra una nota en el reporte (REQ-5, REQ-10).
- Respuestas del PO v11: Q30 una celda que queda vacía tras eliminar los espacios al inicio y al final se considera celda vacía para validación y procesamiento (REQ-2, REQ-5.11, REQ-11); Q31 (REEMPLAZA el matiz de Q28 "si eso impide continuar o completar la cotización") si la aplicación no completa Departamento, Provincia o Distrito cuando corresponde, la fila es fallida aunque la aplicación permita continuar, con captura según O-1 (REQ-5.8, REQ-9, REQ-11); Q32 la aplicación determina según el producto cuándo corresponde Propuesta Salud o Propuesta Pensión; si llega un valor para una propuesta que no aplica, no se ingresa, la fila continúa y se registra una nota en el reporte (REQ-4, REQ-10, REQ-11; retira el supuesto previo sobre "cuando correspondan"); Q33 cantidad de trabajadores y monto de planilla no se validan en el framework, se envían a la aplicación y, si esta los rechaza y no permite completar la cotización, la fila es fallida con captura según O-1 (REQ-5.6, REQ-5.11, REQ-5.12, REQ-11).
- Decisión R-6 (a) de la revisión v11 (humano, derivada de Q33): REQ-5.12 prevalece sobre REQ-5.10 para la cantidad de trabajadores y el monto de planilla. Si la aplicación los rechaza y no permite completar la cotización, la fila es fallida (no "inválida y fallida"), con captura según O-1. Si la aplicación muestra una validación sobre ellos pero aun así permite completar la cotización, la fila es Éxito si se cumplen las condiciones de REQ-12 y el mensaje de validación se registra en el reporte con captura (REQ-5.10, REQ-5.12, REQ-5.13, REQ-11, REQ-12).
- Decisión R-7 (a) de la revisión v11 (humano, derivada de Q32 y Q33): una Propuesta Salud o Propuesta Pensión que corresponde al producto según la aplicación y viene vacía en el Excel se envía a la aplicación, igual que la cantidad y la planilla; no es "celda vacía de un campo obligatorio" del framework (REQ-5.11). Si la aplicación la rechaza y no permite completar la cotización, la fila es fallida con captura según O-1 (REQ-4.1, REQ-5.10, REQ-5.11, REQ-11).
- Corrección R-8 de la revisión v11: cuando la ubicación no se completa, la fila queda fallida y no se ejecutan sus pasos restantes (REQ-5.8); el escenario "Fila exitosa" exige además que no haya fallos registrados en la fila (REQ-12).
- Respuestas v12 (historial de cambios de la spec, HU v11 → v12): Q40 Actividad a Realizar y Sub Actividades las completa automáticamente la aplicación y ya no se toman del Excel; REQ-5.2 queda con Productos, Tipo de Tasa (seleccionado en el formulario), Tarifario Pensión y Tarifario Salud desde el Excel; el hito de REQ-9 "selección de actividad y subactividad" pasa a "actividad y subactividad completadas por la aplicación"; se ajustan el CA "Formulario completo", el modelo de datos y el flujo de design.md y las tareas 3.1, 5.5 y 9 de tasks.md; no se define regla de validación para ellas (P-1). Q39 solo RUC, contratante de prueba RUC 20000000006: dato del ambiente, nota en REQ-5.1 sin cambiar la regla.
- Respuestas v13 (historial de cambios de la spec, HU v12 → v13): Q41 Trabajos en Mina es una casilla del formulario que se marca si la columna del Excel viene marcada (REQ-5.14, columna opcional en REQ-5.11); con ella marcada la aplicación no genera número y muestra un mensaje de aprobación por técnica, que se valida por su aparición sin comparar el texto exacto junto con la ausencia de número, con captura de la pantalla y observación en lugar del número (REQ-8.2, REQ-10.1); la fila es Éxito con observación (REQ-12.2, REQ-10.5); marcado sin mensaje y sin número es fallo dentro de la aplicación con captura (REQ-11.6 y tabla de REQ-11). Se ajustan la terminología de fila fallida, el modelo de datos, flujos, manejo de errores y decisiones de design.md, y las tareas 3.1, 5.6 (nueva), 8, 10, 11 y 12 de tasks.md. Preguntas abiertas no bloqueantes P-2 (formato de "marcado") y P-3 (resultados del cálculo en la fila con Trabajos en Mina), resueltas después con Q45 y Q46. Q42 (cualquier credencial inválida sirve, el usuario no se bloquea), Q43 (Tasa Flat y el juego 2 de tarifarios sin campos adicionales) y Q44 (las cotizaciones creadas quedan como data de prueba en calidad, sin limpieza) son datos de ejecución y no cambian requisitos.
  - Q45 (resuelve P-2): la columna Trabajos en Mina se escribe "Si" cuando se marca; vacía se considera no marcada (REQ-5.14 y su esquema de escenario, modelo de datos de design.md, tareas 3.1 y 5.6). El tratamiento de cualquier otro valor queda como pregunta abierta no bloqueante P-4, sin regla inventada.
  - Q46 (resuelve P-3): con Trabajos en Mina = Si la aplicación muestra los resultados del cálculo y se capturan como en cualquier fila; la única diferencia es que en lugar del número aparece el mensaje de aprobación por técnica. La HU no cambia (coherente con CA11). Se ajustan REQ-7, REQ-8.2 (la generación de la cotización en esa fila se prueba con que la aplicación procese la cotización y muestre la pantalla final con el mensaje, HU CA7, Q41) y REQ-12.2 con sus escenarios (revisión v13, V-5).
  - Correcciones de la revisión v13: V-6 el caso "Trabajos en Mina marcado y la aplicación muestra número" es Fallo dentro de la aplicación con captura (O-1), agregado a la tabla de REQ-11, a un esquema de escenario de REQ-8 y a "Manejo de errores" de design.md; V-7 Trabajos en Mina agregado a las listas de celdas opcionales vacías de REQ-11.2, de la fila del framework en la tabla de REQ-11, de la misma fila en design.md y de la tarea 5.4; V-8 la "Terminología" de design.md ahora incluye la salvedad de Trabajos en Mina, con lo que el historial v13 queda alineado.
- Respuestas v14 (historial de cambios de la spec, HU v13 → v14): Q47 (respuesta del QA) REEMPLAZA la parte de Q41 sobre el número: con Trabajos en Mina = "Si", la aplicación sí genera número de cotización e indica que la transacción queda pendiente de aprobación por el área técnica (confirmado en calidad con la cotización 400964). Nueva regla: la fila es Éxito con observación cuando se cumplen todas estas condiciones: la cotización se generó, los resultados se capturaron (Q46), el número no es nulo ni vacío y el mensaje de aprobación técnica está visible; se registran el número y la observación. Es Fallo, con captura (O-1 v10), si falta el número o falta el mensaje. La generación en esa fila vuelve a probarse con el número, igual que en REQ-8.1. Se ajustan REQ-8.2 y sus escenarios, REQ-10.1 y su escenario, REQ-11.6 y la tabla de REQ-11 (que aparezca número ya no es fallo; son fallo la falta de número y la falta de mensaje), REQ-12.2 y sus escenarios, con Q47 en los orígenes; por coherencia, la terminología de la Introducción, la línea "Base" y la nota de P-3. En design.md: terminología, pages, modelo de datos y reporte, flujos (principal, alterno y error), manejo de errores y la decisión de Trabajos en Mina. En tasks.md: tareas 8, 10, 11 y 12. El texto del mensaje se sigue validando por su aparición, sin comparar el texto exacto (Q41). P-4 sigue abierta.
- Correcciones de forma de la revisión v9: O-3 orden del flujo en design.md alineado con los hitos de CA8 (ubicación antes de tarifarios); O-4 orígenes sin la etiqueta H-1; O-5 EARS de REQ-5 y REQ-11 separados en cláusulas.
