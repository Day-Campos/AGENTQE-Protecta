# Revisión de especificación · SCTR-1 (HU v14) · Revisión acotada del cambio Q47

Esta revisión independiente cubre solo el cambio de v13 a v14: Q47 reemplaza la parte de Q41 sobre el número. Fuentes contrastadas: `backlog/SCTR-1.md` (HU v14: CA7 Número de cotización, CA9 Reporte, CA10 Manejo de errores y CA11 Condición de éxito) y `specs/SCTR-1/{requirements,design,tasks}.md`. Lo que no cambió sigue como quedó en la revisión v13, que fue APPROVED. No se edita la spec, no se aprueba en nombre del humano y no se publica en Jira.

## Tabla de verificación (alcance del cambio v14)

| Criterio | Resultado | Nota |
|---|---|---|
| Fidelidad a HU v14 / Q47 | OK | REQ-8.2 copia lo que dice CA7: la aplicación genera el número e indica que la transacción queda pendiente de aprobación técnica. Se valida que el número no sea nulo ni vacío y que aparezca el mensaje, se captura la pantalla y se registra el número con la observación. REQ-10.1 sigue a CA9 ("número ... y la observación"). REQ-12.2 tiene las cuatro condiciones pedidas: generación probada con el número, resultados capturados, número no nulo ni vacío y mensaje visible. Si falta el número o falta el mensaje, la fila es Fallo con captura según O-1. Se cita la cotización 400964. |
| Restos de "en lugar del número" o "sin número = éxito" | OK | En las partes vigentes de los tres archivos no queda nada de eso. La frase solo aparece en entradas históricas: Respuestas v13, Q46 y la nota de P-3 resuelta, que aclara de forma explícita que Q47 la reemplaza. En design, "Riesgos y decisiones" nombra la regla de Q41 solo como alternativa descartada. |
| Reglas inventadas | OK | Exigir "resultados capturados" para el Éxito con observación viene de CA11 (regla general) y de Q46, no es nuevo. Que la validación del mensaje sea "sin comparar el texto exacto" sigue apoyada en Q41, porque Q47 solo reemplaza la parte del número. P-4 sigue abierta y sin regla. |
| Consistencia requirements / design / tasks | OK con notas | REQ-8.2, la tabla de REQ-11, REQ-12.2, las secciones Terminología, Modelo de datos, Flujos y Manejo de errores de design, y las tareas 8, 10, 11 y 12 están alineados. Hay detalles de forma en N-1 a N-3. |
| Trazabilidad tasks → REQ → HU | OK | REQ-8.2 → tareas 8 y 11; REQ-10.1 → tarea 10; REQ-11.6 → tarea 11; REQ-12.2 → tarea 12. Los Origen de REQ-8, 10, 11 y 12 citan HU CA7 y Q47. |
| Gherkin | OK | REQ-8 tiene un escenario de éxito y un esquema con 3 ejemplos de fallo (sin número con mensaje, número sin mensaje, ni número ni mensaje). El esquema de REQ-12 cubre la falta de mensaje, el número nulo o vacío, la falta de resultados y el fallo registrado. Todo se puede verificar. |
| Alcance | OK | No se agregan funciones. |

## Hallazgos

- **N-1 · Nota menor · requirements.md, Introducción, "Terminología".** La lista de filas fallidas menciona la "cotización sin número, incluida la fila con Trabajos en Mina marcado". No menciona la fila con Trabajos en Mina que tiene número pero no tiene el mensaje de aprobación técnica, que es Fallo según REQ-8.2, REQ-11.6 y REQ-12.2. Además, la salvedad de Éxito con observación no menciona los resultados capturados, aunque la de design.md sí lo hace. **Sugerencia:** agregar "o sin mensaje de aprobación técnica" e igualar el texto con el de design.md.
- **N-2 · Nota menor (sigue de la revisión v13) · requirements.md, tabla de REQ-11, filas de Trabajos en Mina "sin número…" y "con número y sin mensaje…".** La columna REQ dice "5, 8, 12" y "8, 12", pero design.md, "Manejo de errores", dice "5, 8, 11, 12" y "8, 11, 12". **Sugerencia:** agregar 11 en requirements.
- **N-3 · Nota menor · requirements.md, REQ-10, escenario "Número y observación de aprobación técnica" y REQ-12, escenario "Fila no exitosa".** El "Dado" de REQ-10 no dice "no nulo ni vacío" ni "resultados capturados", pero termina en "Éxito con observación". El "Dado" de REQ-12 "Fila no exitosa" habla de "tres condiciones" sin limitarse a las filas sin Trabajos en Mina; esto ya era N-1 en v13. En los dos casos la regla queda clara por REQ-12.2. **Sugerencia:** alinear ambos "Dado" con REQ-12.2.
- **Nota de proceso.** La aprobación de la spec v13 caducó con la HU v14. Hay que rehacer los casos de Trabajos en Mina: el Éxito con observación ahora exige el número, y el caso "número visible = Fallo" de v13 desaparece. Hay que agregar los fallos "número sin mensaje" y "mensaje sin número", y regenerar la estrategia y los casos que dependan de esto.

## Veredicto

**Veredicto:** APPROVED

El cambio sigue fielmente a la HU v14 y a Q47. No quedan restos vigentes de la regla anterior, no hay reglas inventadas y los tres archivos son consistentes y trazables. N-1 a N-3 son de forma y no impiden aprobar. La aprobación formal la da un humano con `python3 tools/history.py approve SCTR-1 spec --by <nombre>`.
