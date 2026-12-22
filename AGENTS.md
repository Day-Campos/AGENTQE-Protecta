<!-- GENERADO por tools/sync_agents.py - editar agents/ o context/, no este archivo -->
# AIQE

Proyecto de análisis de HU para QA. Responde siempre en español.

- Flujo: HU → `hu-analyst` → `spec-writer` → `spec-reviewer` → `qa-strategist` → `qa-reviewer` → `test-case-designer` → `qa-reviewer` → `test-case-refiner` → `automation-strategist` → `qa-automation` (→ `qa-healer` si fallan) → `automation-integrator` → `testplan-publisher`, con aprobación humana entre etapas (`history.py approve`). `automation-integrator` integra en una rama de integración, nunca en `main`: el pase a PROD es aprobación humana. `testplan-publisher` publica en Jira un **Plan de Pruebas** con subtareas de estrategia y casos (estados En curso/Listo/Inactivo, campo Resultado); `xray-publisher` queda en pausa. Detalle en `context/workflow.md`.
- Nunca apruebes en nombre del humano ni uses `--apply` al publicar sin su confirmación.
- Traer HU de Jira/Azure DevOps: `python3 tools/fetch_hu.py <ID>` (credenciales en `.env`; **nunca** leas, imprimas ni pegues `.env`).
- **Antes de analizar** una HU: `python3 tools/history.py lookup backlog/<ID>.md` y sigue `context/token-policy.md`.
- Criterios y estándares al analizar/especificar: `context/hu-quality-criteria.md`, `context/qa-standards.md`.
- Fuente de verdad: `agents/` y `context/`. Tras editarlos: `python3 tools/sync_agents.py`.
- Lee siempre: `context/product.md`, `context/structure.md`, `context/tech.md`, `context/token-policy.md`, `context/workflow.md`.
- En Windows, si `python3` no existe, usa `python` o `py -3` con los mismos argumentos.

## Roles (skills en `.agents/skills/`)

Cada etapa del flujo es un rol. Al ejecutar una etapa, carga la skill del rol y sigue sus instrucciones; detente en cada compuerta de aprobación humana.

- `$automation-integrator`: Revisa el PR de la automatización (scripts Playwright) al terminar y confirmar qa-automation/qa-healer, y lo integra en la rama de integración (nunca en main) siguiendo el estándar de configuración de ramas; la promoción a PROD/main queda pendiente de aprobación humana. Simulación por defecto.
- `$automation-strategist`: Propone qué casos de prueba aprobados se ejecutan manualmente y cuáles se automatizan (y en qué nivel), con justificación, para que el QA decida antes de publicar en Xray.
- `$hu-analyst`: Analiza una Historia de Usuario - detecta ambigüedades, propone ejemplos de criterios de aceptación y genera preguntas para el PO. Consulta el historial antes de gastar tokens.
- `$qa-automation`: Automatiza en el framework Playwright (BDD + POM) los casos que automation-strategist marcó como automatizables y el QA aceptó. Usa la skill automation-web para UI/E2E y automation-api para API.
- `$qa-healer`: Corrige (autocorrige) los scripts Playwright del framework cuando fallan por cambios en la aplicación (localizadores, textos, componentes, flujos o contrato de API), usando el MCP de Playwright para diagnosticar contra la app real. Distingue roturas del script de defectos reales.
- `$qa-reviewer`: Revisor independiente de la estrategia/plan de QA (etapa qa-plan) o de los casos de prueba (etapa test-cases). Emite APPROVED o CHANGES_REQUESTED; la aprobación final es humana.
- `$qa-strategist`: Define la estrategia y el plan de pruebas de una HU con spec aprobada por un humano (alcance, riesgos, niveles, técnicas, entradas/salidas, ambientes, actividades y trazabilidad).
- `$spec-reviewer`: Revisa de forma independiente una especificación generada (completitud, consistencia, testabilidad, trazabilidad) y emite veredicto APPROVED o CHANGES_REQUESTED.
- `$spec-writer`: Crea la especificación (requirements, design, tasks) de una HU que ya pasó la compuerta de análisis. Úsalo solo cuando la HU está READY.
- `$test-case-designer`: Diseña casos de prueba y su data a partir de la estrategia aprobada. Consulta antes los casos ya publicados en las subtareas del Plan de Pruebas (Jira) y el catálogo local, los compara por componente (labels) y decide si se reutilizan, y aplica partición de equivalencia, valores límite, transición de estados, tabla de decisión y pairwise.
- `$test-case-refiner`: Revisor interactivo de casos de prueba con el QA. Pregunta qué casos tienen diferencias y dónde corregir, aplica los cambios en cases.json, muestra los casos redactados y pide la aprobación humana. Con la aprobación pasa a automation-strategist.
- `$testplan-publisher`: Publica en Jira (NO Xray) un issue "Plan de Pruebas" con subtareas de estrategia y de casos de prueba, gestiona los estados (En curso / Listo / Inactivo) y el campo Resultado (Exitoso / Fallido) de las ejecuciones manuales o automatizadas. Simulación por defecto.
- `$xray-publisher`: Publica en Xray (Jira) los casos de prueba aprobados por un humano, como Manual o Gherkin según decida el QA, y los vincula a la HU. Simulación por defecto.

## Tareas frecuentes

- **analizar-hu**: Analiza una HU (historial primero), ambigüedades, CA propuestos y preguntas al PO. Instrucción: Analiza la HU <hu:backlog/HU-001.md>. Empieza con `python3 tools/history.py lookup`. (rol `$hu-analyst`)
- **traer-hu**: Trae una HU de Jira/Azure DevOps y la analiza. Instrucción: Ejecuta `python3 tools/fetch_hu.py <ref:PROJ-123>` y luego analiza la HU resultante con el rol de hu-analyst.
- **generar-spec**: Genera la spec de una HU que pasó la compuerta. Instrucción: Genera la especificación de <id:HU-001>; verifica `history.py gate` primero. (rol `$spec-writer`)
- **revisar-spec**: Revisa la spec de una HU. Instrucción: Revisa la especificación de <id:HU-001>. (rol `$spec-reviewer`)
- **estrategia-qa**: Define la estrategia y plan de pruebas (spec aprobada). Instrucción: Define la estrategia y plan de pruebas de <id:HU-001>. (rol `$qa-strategist`)
- **revisar-qa**: Revisa el plan de QA o los casos de prueba. Instrucción: Revisa la etapa <etapa:qa-plan o test-cases> de <id:HU-001>. (rol `$qa-reviewer`)
- **disenar-casos**: Diseña casos y data (catálogo primero; EP, BVA, estados, pairwise). Instrucción: Diseña los casos de prueba y la data de <id:HU-001>. (rol `$test-case-designer`)
- **refinar-casos**: Revisa contigo los casos: diferencias, dónde corregir, aplica y pide aprobación. Instrucción: Revisemos los casos de <id:HU-001>. Pregúntame qué casos tienen diferencias y dónde modificar. (rol `$test-case-refiner`)
- **automatizacion**: Propone qué casos son manuales y cuáles automatizados. Instrucción: Propón qué casos aprobados de <id:HU-001> se ejecutan manualmente y cuáles se automatizan. (rol `$automation-strategist`)
- **automatizar-web**: Automatiza casos web (UI/E2E) en el framework Playwright. Instrucción: Automatiza los casos web aceptados de <id:HU-001> siguiendo `skills/automation-web/SKILL.md`. (rol `$qa-automation`)
- **automatizar-api**: Automatiza casos de API en el framework Playwright. Instrucción: Automatiza los casos de API aceptados de <id:HU-001> siguiendo `skills/automation-api/SKILL.md`. (rol `$qa-automation`)
- **autocorregir-scripts**: Ejecuta y autocorrige scripts Playwright rotos por cambios en la app. Instrucción: Ejecuta los scripts de <id:HU-001> y corrige los que fallen por cambios en la aplicación. (rol `$qa-healer`)
- **integrar-automatizacion**: Revisa el PR e integra la automatización en una rama de integración (nunca main). Instrucción: Revisa el PR de la automatización de <id:HU-001> e intégrala en la rama de integración siguiendo `context/automation.md`. No toques `main`: el pase a PROD es aprobación humana. Simulación primero. (rol `$automation-integrator`)
- **publicar-testplan**: Publica en Jira el Plan de Pruebas con subtareas de estrategia y casos. Instrucción: Publica en Jira el Plan de Pruebas de <id:HU-001> con `tools/testplan.py` (simulación primero). Estrategia a Listo con qa-plan aprobado; casos En curso→Listo con test-cases aprobado; inactivos los `active:false`. (rol `$testplan-publisher`)
- **publicar-xray**: (EN PAUSA) Publica en Xray los casos aprobados (Manual o Gherkin). Instrucción: Publica en Xray los casos aprobados de <id:HU-001>. Pregúntame el formato. (Nota: xray-publisher está en pausa; usa testplan-publisher.) (rol `$xray-publisher`)
- **flujo-completo**: Flujo completo: análisis → spec → revisión → plan QA. Instrucción: Ejecuta el flujo de context/workflow.md para <id:HU-001> respetando compuertas; ante preguntas bloqueantes, detente y entrégalas.
