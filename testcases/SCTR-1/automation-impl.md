# Implementación de la automatización · SCTR-1

**Fecha:** 2026-12-10 · **Framework:** `Automation/` (Playwright + playwright-bdd + POM) · **Ambiente:** calidad real (`ENV=qa`, extranet `/extranet/login`), sin mock.
**Ejecución:** `cd Automation && ENV=qa npm run test:sctr` (solo chromium, 1 worker, 0 reintentos; cada corrida crea cotizaciones reales, Q44).
**Registro de cotizaciones creadas:** `Automation/reports/sctr/cotizaciones-creadas.csv` (no versionado).

Piezas comunes a todos los casos:
- Feature: `Automation/tests/features/cotizacion-sctr/cotizacion.feature` (`@cotizacion-sctr @web @retries:0 @timeout:600000 @mode:default`).
- Flow: `Automation/tests/flows/cotizacion-sctr.flow.ts` · Steps: `Automation/tests/steps/cotizacion-sctr.steps.ts`.
- Pages: `SctrLoginPage`, `SctrMenuPage`, `SctrCotizadorPage`, `DialogoPage` (common).
- Excel: `tests/support/data/cotizacion-sctr.excel.ts` (estructura de `docs/SCTR-General.xlsx`, hoja `Cotización`, encabezado en fila 4); cada escenario genera su Excel en `test-results/` y lo entrega por ruta local.

Todos los casos están en el mismo feature (`Automation/tests/features/cotizacion-sctr/cotizacion.feature`) y usan el flujo `cotizacion-sctr` (`CotizacionSctrFlow`). Nivel: UI/E2E en calidad real.

**Alcance (ronda 14):** 18 casos activos (001, 002, 010, 014, 020, 021, 024, 026, 032, 034, 036, 037, 048, 131, 134, 137, 155, 156). Los 14 inactivos conservan su escenario con `@inactivo` y `npm run test:sctr` los excluye (`not @inactivo`).

| TC | Ola | Tags de suite | Estado | N° de cotización (última corrida) |
|---|---|---|---|---|
| TC-SCTR-1-001 | 1 | `@smoke @regresion-min @regresion` | Implementado, pasa | 401010 (re-ejecución tras cambios del flujo; antes 400939) |
| TC-SCTR-1-002 | 1 | `@smoke @regresion-min @regresion` | Implementado, pasa (re-ejecutado) | — (credencial inválida: no se lee el Excel) |
| TC-SCTR-1-014 | 1 | `@regresion-min @regresion` | Implementado, pasa | 401011 (antes 400938) |
| TC-SCTR-1-020 | 1 | `@regresion-min @regresion` | Implementado, pasa | 401012 (antes 400940) |
| TC-SCTR-1-021 | 1 | `@regresion-min @regresion` | Implementado, pasa | 401014 (antes 400942) |
| TC-SCTR-1-026 | 1 | `@smoke @regresion-min @regresion` | Implementado, pasa | 401016 (Salud), 401018 (Pensión), 401019 (Ambos) (antes 400943–400945) |
| TC-SCTR-1-027 | 2 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (Tasa Flat, Propuesta Salud 3.20) | 400968 |
| TC-SCTR-1-043 | 2 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa | 400969 |
| TC-SCTR-1-120 | 2 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (nota: Propuesta Pensión no ingresada) | 400971 |
| TC-SCTR-1-121 | 2 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (nota: Propuesta Salud no ingresada) | 400972 |
| TC-SCTR-1-131 | 2 | `@regresion` | Implementado, pasa | 400989 (la corrida previa, 400974, se generó sin la prima: ver nota 2) |
| TC-SCTR-1-132 | 2 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (nota: Prima MP ignorada) | 400990 |
| TC-SCTR-1-134 | 2 | `@regresion` | Implementado, pasa (Prima MP 150.00 marcada; en la app queda Prima Mínima 150.00) | 401004 |
| TC-SCTR-1-135 | 2 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (nota: Prima MS ignorada) | 400997 |
| TC-SCTR-1-137 | 2 | `@regresion` | Implementado, pasa (en la app quedan 150.00 / 120.00) | 401005 |
| TC-SCTR-1-156 | 2 | `@regresion-min @regresion` | Implementado, regla ajustada a Q47 / HU v14 (número + mensaje de aprobación técnica = Éxito con observación). La evidencia de la última corrida cumple la regla nueva (ver nota 1) | 401007 (re-ejecución; antes 400964); ambas en estado PENDIENTE |
| TC-SCTR-1-010 | 2 (negativo) | `@regresion` | Implementado, pasa (corrida 2): Excel inválido "No es un archivo zip/xlsx válido", sin filas, sin captura, global Fallo | — (no crea cotizaciones) |
| TC-SCTR-1-024 | 2 (negativo) | `@regresion` | Implementado, pasa: fila 1 inválida por el framework (Productos vacío), fila 2 Éxito, global Fallo | 401394 (fila 2) |
| TC-SCTR-1-028 | 2 (negativo) | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (corrida 2): fila 1 inválida por el framework (Oficina vacía), fila 2 Éxito, global Fallo. La app no preasigna oficina (nota 7) | 401408 (fila 2) |
| TC-SCTR-1-029 | 2 (negativo) | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, **no pasa en una sola corrida por lentitud del ambiente**; cada fila se verificó por separado (nota 7) | 401411 (fila 2, corrida 2) |
| TC-SCTR-1-037 | 2 (negativo) | `@regresion` | Implementado, pasa: fila 1 Fallo con captura y mensaje "No hay información con los parámetros enviados", fila 2 Éxito | 401397 (fila 2) |
| TC-SCTR-1-038 | 2 (negativo) | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (corrida 2): fila 1 inválida por el framework (Tipo Documento vacío), fila 2 Éxito | 401412 (fila 2) |
| TC-SCTR-1-039 | 2 (negativo) | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, **sin resultado**: la app rechazó la credencial válida en las 2 corridas (nota 8) | — |
| TC-SCTR-1-048 | 2 (negativo) | `@regresion` | Implementado, pasa (corrida 2): fila 1 Fallo con captura, Tarifario SALUD "TARIFARIO-ZZZ" no ofrecido por la app (nota 7); fila 2 Éxito | 401414 (fila 2) |
| TC-SCTR-1-155 | 2 (negativo) | `@regresion` | Implementado, pasa: la app solo ofrece RUC; fila 1 Fallo con captura (DNI no aceptado), fila 2 Éxito | 401400 (fila 2) |
| TC-SCTR-1-031 | 3 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, **sin resultado**: corrida 1 la app no completó la ubicación (se añadió espera); corrida 2 credencial válida rechazada (nota 8) | — |
| TC-SCTR-1-032 | 3 | `@regresion` | Implementado, pasa (Salud, Tasa Flat, juego 2) | 401401 |
| TC-SCTR-1-033 | 3 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, **falla: posible defecto** — con TARIFARIO PENSIÓN SCTR 2026 V3 el campo PROPUESTA de Pensión queda deshabilitado (nota 9) | — |
| TC-SCTR-1-034 | 3 | `@regresion` | Implementado, pasa (corrida 2; la 1 agotó la carga del ambiente) | 401416 |
| TC-SCTR-1-036 | 3 | `@regresion` | Implementado, pasa con TARIFARIO PENSIÓN SCTR 2026 V1 y TARIFARIO SALUD CANALES V2 (Ambos, Tasa Flat). V3 está fallando según el PO; el 036 usa V1 (nota 11) | 401458 |
| TC-SCTR-1-138 | 3 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, **sin resultado**: credencial válida rechazada en las 2 corridas (nota 8) | — |
| TC-SCTR-1-139 | 3 | `@regresion` | **Inactivo por decisión del QA (ronda 14)**; escenario conservado con `@inactivo`, no se ejecuta. Último estado: Implementado, pasa (Prima MP 150.00 marcada, Salud sin marcar) | 401405 |

## Notas de la ejecución contra la app real (2026-12-10)
1. **TC-SCTR-1-156 (Trabajos en Mina = "Si"), Q47 / HU v14.** Se ejecutó 2 veces con el mismo resultado (400964 y 401007). La casilla queda marcada y los resultados del cálculo se ven y se capturan (Prima Comercial Total 210.70 con los datos del caso). El diálogo final, que solo tiene el botón "OK", dice textualmente: "Información Se ha generado correctamente la cotización N° 401007, La transacción se encuentra pendiente de aprobación por el área TÉCNICA." Tras pulsar OK, la app navega a "Consulta de Cotización", donde la cotización figura con estado **PENDIENTE**.
   - **Regla vigente (Q47):** la fila es **Éxito con observación** si la casilla queda marcada, los resultados se ven y se capturan, el número no es nulo ni vacío y aparece el mensaje de pendiente de aprobación por el área técnica. Se registran el número y la observación. Es **Fallo** con captura si falta el número o el mensaje.
   - **Ajuste:** el flujo y el escenario ya aplican Q47. El mensaje se reconoce por "pendiente de aprobación … técnica", sin distinguir mayúsculas ni tildes.
   - **Evaluación sin nueva corrida:** la evidencia de la 401007 cumple las 4 condiciones, así que con la regla nueva la fila es Éxito con observación. No se volvió a ejecutar el caso porque el coordinador indicó que no hacía falta.
   - **Evidencia:** `Automation/reports/sctr/evidencia-156/` (reporte HTML con capturas y JSON de la corrida anterior al ajuste, `ejecucion.log` y `consulta-401007.png`).
2. **Prima Mínima Propuesta.** La app la aplica **después de "Calcular"**: la Prima Neta se actualiza sin recalcular, y un nuevo "Calcular" la borra. El flujo sigue ese orden, que dicta la aplicación (design.md). La cotización 400974, de una corrida anterior del 131, se generó sin la prima de 120.00 porque entonces la prima se marcaba antes de calcular.
3. **TC-SCTR-1-134 y TC-SCTR-1-137: no eran defectos de la app.** La app recalcula (`POST GetReTariff`) cuando el campo de la prima pierde el foco. Si se hace clic en "Aceptar" o en la otra casilla antes de que termine ese recálculo, el re-render se come el clic: "Aceptar" no abre la confirmación (134) o la segunda casilla no se marca (137).
   - **Corrección:** tras escribir la prima se pulsa Tab, se espera la respuesta de `GetReTariff` y el fin de la carga, y se verifican casilla y valor (`SctrCotizadorPage.configurarPrimaMinima`).
   - **Verificación:** antes de corregir, lo comprobé en exploración cancelando en la confirmación, así que no se crearon cotizaciones. Luego 134 y 137 pasaron (401004 y 401005), y la consulta muestra las primas guardadas (150.00; 150.00 / 120.00).
   - **Observación:** al pulsar "Aceptar", la consola de la app registra `TypeError: Cannot read properties of null (reading 'parentNode')`. No bloquea.
   - **Red:** sin errores HTTP de los servicios de la app. Solo aparecen peticiones abortadas propias de la navegación (chunks JS, hotjar, recaptcha).
4. *(Sin uso: la antigua nota del 137 queda cubierta por la nota 3.)*
5. **R-6 (a).** Si la app muestra una validación que se puede cerrar al calcular o al aceptar, se registra el mensaje con captura como observación y la fila sigue. Solo es Fallo si la app no deja completar la cotización. En estas corridas no apareció ninguna validación de ese tipo.

## Notas de la Ola 2 (negativos) y la Ola 3 (2026-12-11)
6. **Ejecución.** Corrida 1: los 16 casos, una vez (5 pasan). Corrida 2: solo los 11 que no llegaron a evaluarse por el ambiente o por esperas del script (5 pasan). No se re-ejecutó nada más. Evidencia: `Automation/reports/sctr/evidencia-ola3/` (`corrida1.log`, `corrida2.log`, `reporte-corrida1/`, `reporte-corrida2/` con capturas y JSON, `propuesta-pension-v1.png` y `propuesta-pension-v3.png`). Ajustes del script entre corridas: espera del reCAPTCHA en el login, espera de la ubicación completa (Departamento, Provincia, Distrito) y mensaje claro cuando la app no ofrece un valor del catálogo.
7. **R26/P30 (028, 029, 048) y 155.** La app **no preasigna** la oficina: el combo del broker queda vacío, así que 028 lo detecta el framework antes de usar la app. Oficina (ng-select, 197 oficinas), Tarifario (select) y Tipo Documento (select, solo RUC) son **catálogos cerrados**: la app no admite texto libre ni muestra mensaje; "OFICINA-ZZZ", "TARIFARIO-ZZZ" y "DNI" no se pueden forzar. El rechazo queda registrado como Fallo con captura y la causa "<campo> "<valor>" no aceptado: la aplicación no lo ofrece en su catálogo (opciones: …)"; para Oficina se adjunta también la captura del desplegable abierto. **No hay mensaje de la app** en estos casos. Si el QA exige un rechazo con mensaje, 029 y 048 quedan bloqueados. 029: la fila 1 se verificó en la corrida 1 (rechazo de catálogo) y la fila 2 en la corrida 2 (401411); en cada corrida la otra fila falló porque la pantalla de carga del ambiente superó 60 s.
8. **Credenciales válidas rechazadas (ambiente).** El 2026-12-11, con el usuario autorizado, la app respondió "No hemos podido validar tus credenciales" (o no terminó el login) en 6 de 16 inicios de sesión en la corrida 1 y en 3 de 11 en la corrida 2, aun esperando el reCAPTCHA. En las corridas del 2026-12-10 no se observó. Se atribuye al reCAPTCHA/ambiente; no se insistió para no arriesgar el bloqueo del usuario. 039, 031 y 138 quedan sin resultado.
9. **Posible defecto: PROPUESTA de Pensión con TARIFARIO PENSIÓN SCTR 2026 V3.** Exploración sin generar cotización: con V1, al marcar PROPUESTA el campo queda habilitado (valor 0); con V3 la casilla queda marcada pero el campo queda **deshabilitado y vacío**, así que no se puede ingresar 3.50. Afecta a 033 y 036 (falla en las 2 corridas de 033). Puede ser una regla del tarifario V3 o un defecto: decide el PO/QA. Si es regla, el caso debería tratar la propuesta como "no aplica" (no se ingresa, nota y la fila sigue).
10. **Ronda 14 (cambio de alcance).** El QA dejó inactivos 027, 028, 029, 031, 033, 038, 039, 043, 120, 121, 132, 135, 138 y 139. No se ejecutan ni se re-ejecutan; los pendientes que tenían (029, 031, 039, 138) quedan cancelados. Sus cotizaciones ya creadas siguen en el CSV. La nota 9 queda superada para el 036 (ver nota 11).
11. **TC-SCTR-1-036: cambio de tarifario (2026-12-11).** V3 está fallando según el PO; el 036 usa V1. El escenario cambió "Tarifario Pension" a "TARIFARIO PENSIÓN SCTR 2026 V1" (Tarifario Salud sigue en "TARIFARIO SALUD CANALES V2"). Se ejecutó una vez: pasa, N° 401458 (registrado en el CSV). Ya no se trata como posible defecto del framework; la observación de la nota 9 sobre V3 (campo PROPUESTA de Pensión deshabilitado) queda como referencia de lo que falla en V3.
