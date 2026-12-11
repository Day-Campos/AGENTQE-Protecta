# Revisión QA · Estrategia y plan de pruebas · SCTR-1 (iteración 9, spec v14)

**Etapa:** qa-plan · **Revisado:** `specs/SCTR-1/qa-strategy.md` (ronda 12: negativos de fila 028, 038, 039 y 155; corrección de N1) · **Contrastado con:** `specs/SCTR-1/requirements.md` (v14, aprobada), `specs/SCTR-1/design.md`, `testcases/SCTR-1/cases.json` (`active` distinto de false) y `testcases/SCTR-1/refinement.md` (ronda 12). Revisión incremental: solo se verifican los cambios desde la iteración 8.

**Veredicto:** APPROVED

Resumen: el conteo coincide con `cases.json`. Hay 147 casos: 32 activos (2 de login, 21 de creación y 9 negativos) y 115 inactivos. La lista de activos es igual a la de la estrategia. `testcases.py validate SCTR-1` devuelve valid. Los 4 casos nuevos son lotes de 2 filas en los que la fila 2 se procesa y el global es Fallo (REQ-10.2). Están bien clasificados:
- 028, 038 y 039 son celda vacía de un campo obligatorio detectada por el framework (REQ-5.11, C3).
- 155 es rechazo de la app con captura (REQ-5.10, O-1). Su esperado se deriva de Q39 y deja como hallazgo para el PO el caso en que la app acepte DNI.

No hay reglas inventadas. La dependencia de 028 con P30 está declarada en R26, en §5 y en §8. N1 está corregido: REQ-10.2 figura en la estrategia y en los `then` de los 8 negativos de fila. G6, C1/C2, C3, R2, R3, R5, R21, las actividades QA-4, QA-9, QA-10, QA-13, QA-15 y QA-16 y las filas de §8 son coherentes con los casos. Los hallazgos que quedan son menores y no bloquean.

## Hallazgos

| # | Severidad | Ubicación | Hallazgo | Corrección sugerida |
|---|---|---|---|---|
| N2 | Baja | §5 salida, primera viñeta ("Si 029 o 048 no se pueden forzar ... (R26)"); R26 | R26 ya incluye 028, pero el criterio de salida solo exime a 029 y 048. Además, 155 tiene un riesgo análogo que no se declara: si el desplegable de Tipo Documento no ofrece DNI, el dato no se puede forzar. En ese caso no queda claro si es un rechazo de la app (C1/C2) o un fallo del framework al seleccionar. | Agregar 028 al criterio de salida. Mencionar 155 en R26, o fijar en QA-13 cómo se clasifica la opción DNI ausente. |
| N3 | Baja | §2, residual R9 ("Confirmación del PO del tratamiento [SUPUESTO P6]" → "155 (tipo DNI no aceptado, Q39)") | 155 no depende del supuesto P6 (contratante inexistente), sino de la respuesta Q39. Ponerlo en la fila de R9 mezcla un supuesto con una respuesta confirmada. | Mover 155 a R3/R5 o anotarlo como "Q39, no supuesto". |
| N4 | Baja | `cases.json`: 024 y 037 | 024 y 037 no tienen `data.filas`, mientras que los otros 6 negativos de fila sí (`"2 (fila 1 negativa, fila 2 válida de la fila base)"`). El lote de 2 filas solo figura en `given`. | Agregar `filas` a 024 y 037 en la próxima ronda del refinador, para que el automatizador lea los datos de forma uniforme. |

## Verificación de los cambios

| # | Cambio | Resultado | Evidencia |
|---|---|---|---|
| 1 | Ronda 12: 028, 038, 039 y 155 activos; 32 activos | Conforme | El conjunto `active != false` coincide con §1, §3, §5, §7, §8 y la nota documental. El total de 147 = 32 + 115 coincide con la ronda 12. |
| 2 | Coherencia con la spec v14 | Conforme (ver N2) | REQ-5.11 y `design.md` (fila inválida del framework, sin captura) sostienen 028, 038 y 039. REQ-5.10, O-1 y Q39 sostienen 155. REQ-4.1 ("si falta la Oficina Comercial … fila inválida") sostiene 028, condicionado a P30. |
| 3 | Trazabilidad | Conforme (ver N3 y N4) | Los 8 casos declaran REQ-10 y REQ-11, más REQ-4 o REQ-5 según corresponda. §8 los ubica en REQ-4, 5.1, 5.9 a 5.11, 10.2, 11.1/11.2, 11.4 y 12.1. |
| 4 | N1 (REQ-10.2) | Resuelto | La estrategia (§1 y §5) y los `then` de 024, 028, 029, 037, 038, 039, 048 y 155 citan REQ-10.2. |

No se editó la estrategia, los casos ni ningún otro artefacto distinto de este archivo. No se publicó nada. La aprobación previa del plan quedó superada por la ronda 12. La nueva aprobación formal es del humano: `python3 tools/history.py approve SCTR-1 qa-plan --by <nombre>`.
