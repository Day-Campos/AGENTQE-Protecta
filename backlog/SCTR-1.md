# SCTR-1 · Crear cotización en la plataforma SCTR en el ambiente de calidad

**Fuente:** Jira · https://edux-team.atlassian.net/browse/SCTR-1
**Tipo:** Historia · **Estado:** Por hacer · **Prioridad:** Medium
**Etiquetas:** comp-cotizador-sctr · **Componentes:** -

## Descripción
*Como* usuario comercial que utiliza la plataforma digital SCTR,

*Quiero* generar cotizaciones de SCTR Salud, SCTR Pensión o ambas mediante la carga masiva de información desde un archivo Excel, de forma automatizada (data-driven),

*Para* obtener el precio de la póliza, registrar el número de cotización generado por el sistema y contar con evidencias automáticas que permitan validar el resultado y compartir la propuesta con el cliente potencial.

h3. Alcance

*Incluye:* automatización de la Cotización SCTR en el ambiente de calidad: lectura de datos desde Excel, captura de evidencias y generación de reporte de ejecución.

*Fuera de alcance:* Emisión SCTR (se tratará en una HU independiente), registro de comentario y adjunto de archivo, validación matemática de las primas calculadas, renovaciones, inclusiones, exclusiones, anulaciones y modificaciones posteriores a la emisión.

h3. Criterios de Aceptación

# *Autenticación.* El proceso inicia con una única autenticación por ejecución, antes de procesar las filas del Excel, con usuario y contraseña de un usuario comercial autorizado para realizar cotizaciones SCTR, en el ambiente de calidad asignado al proyecto. No existe un flujo específico de autenticación o gestión de brokers en el alcance.
#* Credencial inválida: el sistema muestra un mensaje de error.
#* Usuario bloqueado: se impide el acceso.
#* Usuario sin permisos para cotizar SCTR: se restringe el acceso según las reglas del sistema.
# *Fuente de datos.* Tras la autenticación, la información de la cotización se obtiene de un único archivo Excel cuya ruta o URL se entrega por consola. La hoja de cotización contiene la configuración y los datos necesarios, según la estructura documentada en el framework de automatización. Antes de procesarlos, se eliminan los espacios al inicio y al final de los valores leídos; si el valor queda vacío, se considera una celda vacía.
# *Tipos de cotización.* El campo de producto del Excel define el tipo de cotización y un mismo archivo puede contener filas con distintos productos. Valores:
#* Salud.
#* Pensión.
#* Ambos Productos.
# *Formulario.* El proceso completa todos los campos obligatorios con los datos del Excel, respetando las validaciones y catálogos vigentes del sistema:
#* Contratante: Tipo Documento y Número Documento. La longitud válida del documento depende de su tipo y de las validaciones de la aplicación.
#* Datos comerciales: Oficina Comercial y, cuando correspondan según el producto (lo determina la aplicación), Propuesta Salud y Propuesta Pensión. Si llega un valor para una propuesta que no aplica al producto, no se ingresa, la fila continúa y se registra en el reporte.
#* Datos de cotización: Productos, Tipo de Tasa, Tarifario Pensión y Tarifario Salud. Actividad a Realizar y Sub Actividades no se toman del Excel: los completa automáticamente la aplicación.
#* Prima Mínima Salud Propuesta (columna Prima MS) y Prima Mínima Pensión Propuesta (columna Prima MP), opcionales: si el valor viene informado en el Excel, se marca la opción "Prima Mínima Propuesta" correspondiente y se ingresa el valor; si está vacío, no se marca la opción ni se ingresa valor. Si viene informado para una sección que no corresponde al producto de la fila (por ejemplo, Prima MP en una fila de Salud), el valor se ignora, la fila continúa y se registra una nota en el reporte.
#* Cotizador: cantidad de trabajadores y monto de planilla por categoría (Administrativo, Obrero y Obrero Alto Riesgo). La automatización no los valida antes de ingresarlos: los envía a la aplicación y, si esta los rechaza y no permite completar la cotización, la fila se registra como fallida.
#* Trabajos en Mina: casilla del formulario; si la columna Trabajos en Mina del Excel viene marcada, se marca la casilla; si no, no se marca.
#* Departamento, Provincia y Distrito no se toman del Excel: los completa automáticamente la aplicación según la información seleccionada. El proceso valida que queden completados cuando corresponda; si alguno no se completa, la fila se registra como fallida, aunque la aplicación permita continuar con la cotización.
#* No hay límites funcionales adicionales a las validaciones de la aplicación.
# *Secciones según producto.* Si el producto es Salud, se muestra únicamente la sección de Salud; si es Pensión, únicamente la de Pensión; si es Ambos Productos, se muestran ambas.
# *Resultados del cálculo.* Al finalizar el cálculo se captura evidencia de la pantalla del cotizador donde se visualizan claramente, para cada sección mostrada: Tasa Neta, Propuesta (%), Prima Mensual, Prima Neta, Prima Comercial, IGV y Prima Comercial Total. Se valida la generación y visualización de los resultados; esta HU no contempla la validación matemática de las primas.
# *Número de cotización.* El sistema genera un número de cotización, con el formato definido por la aplicación. El proceso valida que no sea nulo ni vacío, captura evidencia de la pantalla final donde se visualiza y lo almacena para su uso en búsquedas posteriores. La unicidad es responsabilidad del sistema. Si la fila tiene Trabajos en Mina marcado, la aplicación genera el número de cotización e indica además que la transacción queda pendiente de aprobación por el área técnica. En ese caso el proceso valida que el número no sea nulo ni vacío y que aparezca el mensaje de aprobación técnica, captura evidencia de la pantalla y registra el número junto con la observación.
# *Evidencias.* Todas las evidencias muestran los formularios completamente llenados con los datos ingresados, e incluyen los hitos principales del flujo:
#* Inicio de sesión (una vez por ejecución).
#* Búsqueda del contratante.
#* Selección de oficina comercial e ingreso de datos comerciales.
#* Selección de producto.
#* Actividad y subactividad completadas por la aplicación.
#* Ubicación geográfica completada por la aplicación.
#* Selección de tarifarios.
#* Ingreso de trabajadores y planillas.
#* Cálculo de primas.
#* Validación de resultados.
#* Generación de cotización y obtención del número de cotización.
# *Reporte de ejecución.* Se genera un reporte que incluye:
#* Fecha y hora de ejecución.
#* Resultado de la ejecución (Éxito, Fallo o Sin datos).
#* Datos utilizados para la prueba.
#* Número de cotización generado y, en las filas con Trabajos en Mina, la observación de aprobación por técnica.
#* Evidencias capturadas durante la ejecución.
#* Resultado individual (Éxito o Fallo) de cada fila procesada.
#* Resultado global: Fallo si al menos una fila presenta error durante el procesamiento, incluido el caso en que todas las filas resultan inválidas (con el motivo registrado para cada fila).
# *Manejo de errores.*
#* Excel inválido (archivo inaccesible, formato incorrecto, hoja requerida inexistente o estructura distinta a la definida) o error de autenticación: la ejecución finaliza inmediatamente, no se procesa ninguna fila, el resultado global es Fallo y el reporte registra la causa del error.
#* Excel sin filas de datos: la ejecución finaliza sin procesar registros, con resultado global "Sin datos", y el reporte indica que no se encontraron filas para procesar.
#* Fila inválida (información insuficiente, inconsistente o no válida según las validaciones de la aplicación): se registra en el reporte con la causa y se continúa con la siguiente fila.
#* Timeout: se registra un error técnico.
#* Error funcional durante la cotización o cotización sin número generado: se registra el caso como fallido.
#* Todo error ocurrido dentro de la aplicación se registra en el reporte con captura de pantalla del punto de fallo, haya o no mensaje visible, y con el mensaje de error cuando exista. Esto incluye los errores de autenticación (credencial inválida, usuario bloqueado, usuario sin permisos), el timeout, las secciones que no corresponden al producto y la ubicación no completada. Solo para el Excel inválido y para los fallos del framework ocurridos fuera de la aplicación se registra el detalle en el reporte, sin captura.
#* No hay reintentos automáticos en esta versión.
#* Las filas con error no detienen el procesamiento del lote.
# *Condición de éxito.* Una fila se considera exitosa solo cuando se validan la generación de la cotización, la captura de los resultados y la obtención del número de cotización. En una fila con Trabajos en Mina marcado se valida además el mensaje de aprobación por técnica: si aparece junto con el número, la fila es Éxito con observación.

h3. Notas
* Los datos de prueba deben estar autorizados para ambientes no productivos; si incluyen información sensible, se cumplen los lineamientos de protección de datos de la organización.
* No hay un máximo definido de filas por archivo ni de tiempo de ejecución; los definirá negocio o el equipo responsable tras las pruebas.
* El formato, ubicación y retención de los reportes y evidencias se definen en la implementación del framework.
* Los nombres de las variables de entorno de las credenciales se definen y documentan en la configuración técnica del framework.