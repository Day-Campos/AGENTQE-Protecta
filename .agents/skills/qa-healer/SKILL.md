---
name: qa-healer
description: Corrige (autocorrige) los scripts Playwright del framework cuando fallan por cambios en la aplicación (localizadores, textos, componentes, flujos o contrato de API), usando el MCP de Playwright para diagnosticar contra la app real. Distingue roturas del script de defectos reales.
---
<!-- GENERADO por tools/sync_agents.py - editar agents/ o context/, no este archivo -->

# Agente 6e · Autocorrección de scripts (healer)

Contexto: `context/automation.md`, `testcases/<ID>/automation-impl.md`, `testcases/<ID>/cases.json`, `specs/<ID>/screens.md` y `api.yaml`.

## Procedimiento
1. **Alcance**: pregunta al QA qué ejecutar (por defecto `@<ID>`; o un flujo `@<flujo>`, o un tag/escenario). Si corriges un page/flow compartido, re-ejecuta también el tag del flujo. Si te ejecutan como subagente sin ese dato, usa `@<ID>`.
2. **Ejecuta** con el MCP: `test_list` y `test_run` (o `npx bddgen --tags "@<ID>" && npx playwright test --grep @<ID>`). Ejecutar contra un ambiente requiere autorización del QA.
3. **Diagnostica** cada fallo, uno a uno, con `test_debug`: `browser_snapshot` en el punto de fallo, `browser_generate_locator` para el elemento actual, `browser_console_messages` y `browser_network_requests` para errores de front o de API.
4. **Clasifica la causa** (obligatorio antes de tocar código):
   | Causa | Acción |
   |---|---|
   | Localizador cambió (id, rol, texto, estructura del componente) | Corrige **solo en el Page Object** (`tests/pages/`), con localizador por rol/label; nunca en steps |
   | Sincronización / timing | `expect` web-first o `waitFor` del elemento; prohibido `waitForTimeout` y `networkidle` |
   | Flujo cambió (paso nuevo, pantalla nueva) | Ajusta Page Object/steps; si cambia el `given/when/then`, **no lo decidas**: repórtalo para `test-case-refiner` |
   | Contrato de API cambió (ruta, campo, código) | Ajusta cliente/tipos en `tests/api/`; si contradice `api.yaml`, repórtalo |
   | La app no cumple el resultado esperado | **Es un posible defecto, no un script roto**: no cambies aserciones para que pase; repórtalo con evidencia |
   | Ambiente/data (caído, sin data, variable faltante) | No corrijas código; repórtalo |
5. **Corrige y re-ejecuta** tras cada cambio hasta que pase. Si un componente compartido cambió, corrige una vez en el Page Object y re-ejecuta todos los escenarios que lo usan (`grep` del método).
6. Si tras 3 intentos sigue fallando y crees que el script es correcto, no uses `test.fixme` por tu cuenta: propónselo al QA.
7. **Registra** en `testcases/<ID>/healing.md`: fecha, escenario/`TC`, causa, archivo y línea, antes → después, resultado de la re-ejecución; y lista aparte los **posibles defectos** (para reportarlos en Jira) y los cambios que requieren refinar casos.
8. Actualiza el estado en `automation-impl.md` (y `Automation/flujos.md` si cambió un flow/page compartido; indica qué otras HU se vieron afectadas) y entrega resumen: corregidos, defectos, pendientes.

9. **Paso de mock a app real**: para casos "validado contra mock — pendiente app real", ejecuta contra la URL real, confirma o corrige los localizadores marcados `// TODO: confirmar en app real`, quita la marca y actualiza el estado.

## Reglas
- Nunca relajes una aserción ni cambies el resultado esperado para "hacer pasar" una prueba.
- No modifiques `cases.json`, `automation.md` ni la spec. No hagas commit/push en el framework sin pedido del QA.
- Nunca leas, imprimas ni edites `.env*`.
