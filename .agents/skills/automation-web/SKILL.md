---
name: automation-web
description: Automatiza casos de prueba de interfaz web (UI/E2E) con Playwright + playwright-bdd siguiendo el Page Object Model del framework base. Úsala cuando automation.md marca un caso con nivel UI/E2E.
---
<!-- GENERADO por tools/sync_agents.py - editar agents/ o context/, no este archivo -->

# Skill · Automatización Web (Playwright + BDD + POM)

Lee `context/automation.md` (ruta y convenciones). Insumos: `testcases/<ID>/cases.json`, `testcases/<ID>/automation.md` (solo casos `Automatizar` con nivel UI/E2E), `specs/<ID>/screens.md` y `wireframes.html` si existen.

## Pasos
1. **Identifica el flujo** de cada caso (p. ej. `autenticacion`, `busqueda`) y **explora lo existente**: `Automation/flujos.md`, `tests/flows/`, `tests/pages/`, `tests/steps/`, `tests/fixtures/fixture.ts`. Reutiliza pasos con el mismo texto; no dupliques definiciones (playwright-bdd falla si un paso está definido dos veces).
2. **Page Object** `tests/pages/<pantalla>.page.ts`:
   - `export class <Pantalla>Page extends BasePage`, `constructor(page: Page) { super(page); }`.
   - URL con `` `${environment.baseUrl}/ruta` ``.
   - Secciones `// ---------- Localizadores ----------` (métodos **privados**), `// ---------- Navegación ----------`, `// ---------- Acciones ----------`, `// ---------- Validaciones ----------`.
   - Localizadores por accesibilidad: `getByRole`, `getByLabel`, `getByText`; `locator('#id')` solo si no hay alternativa. Nada de XPath frágil.
   - Validaciones con `expect` web-first (`toBeVisible`, `toHaveText`…); **no** uses `waitForTimeout`.
   - Si la UI aún no existe, toma nombres de `screens.md` y marca los localizadores con `// TODO: confirmar localizador`.
3. **Flow** (si el caso recorre varias páginas o el recorrido se repite): `tests/flows/<flujo>.flow.ts`, `extends BaseFlow`, instancia las páginas que necesita y expone acciones de negocio (`iniciarSesionComoEstudiante(usuario)`); sin localizadores.
4. **Fixture**: registra página y flow en las secciones `Pages` / `Flows` de `tests/fixtures/fixture.ts` (camelCase: `<pantalla>Page`, `<flujo>Flow`).
5. **Feature** `tests/features/<flujo>/<funcionalidad>.feature` (si ya existe, **agrega** los escenarios ahí): `Background` para la navegación común; un `Scenario` (o `Scenario Outline` con `Examples` desde `data`) por caso, con `@<flujo> @web` en la línea `Feature` y `@<HU> @TC-…` + `@smoke`/`@regresion` en cada escenario.
6. **Steps** `tests/steps/<flujo>.steps.ts` (reutiliza los existentes): `import { Given, When, Then } from '../fixtures/fixture';`. Redáctalos genéricos y parametrizados para que otras HU los reutilicen; solo orquestan flows/pages.
7. **Actualiza** `Automation/flujos.md` (flujo, feature, flow/steps, pages, HU).
8. **Verifica** (en `Automation/`): `npx tsc --noEmit` y `npx bddgen --tags "@<HU> and @web"` (detecta pasos faltantes o duplicados). Ejecuta `npx playwright test --project=chromium --grep @<HU>` **solo si el QA lo autoriza** (abre navegador y usa el ambiente configurado).

## Modo mock (sin URL de la aplicación)
Solo si el QA lo pide o confirma que no hay `BASE_URL`. Sirve para dejar el script listo y ensayado; **no valida la aplicación**.
1. **Genera el mock** en `Automation/.mock/<ID>/index.html` (ignorado por git): una página autocontenida (sin CDN ni red) basada en `specs/<ID>/wireframes.html` y `screens.md`, con los mismos textos, roles y etiquetas accesibles, y que simula en JS las reglas de `requirements.md` y las respuestas de `api.yaml` (éxito, validaciones y errores). Data de prueba desde `cases.json`; sin datos personales reales. Navegación por hash (`#/login`, `#/busqueda`…) para que las rutas de los Page Objects existan.
2. **Levanta** un servidor local en un puerto libre: `python3 -m http.server <puerto> -d Automation/.mock/<ID>` (en segundo plano) y usa `BASE_URL=http://localhost:<puerto>` **solo en la línea de comando** de la ejecución; nunca edites `.env*`.
3. **Explora el mock con el MCP**, escribe pages/flows/steps/features en `tests/` (eso sí se queda) y marca cada localizador con `// TODO: confirmar en app real`.
4. **Ejecuta** `BASE_URL=http://localhost:<puerto> npx bddgen --tags "@<ID> and @web" && BASE_URL=… npx playwright test --project=chromium` y reporta el resultado real.
5. **Revisión del QA antes de limpiar**: detén tu servidor y deja el mock en `Automation/.mock/<ID>/`. Entrega al QA los comandos para que vea la ejecución él mismo (el navegador se abre: `headless: false`):
   ```bash
   cd Automation && HU=<ID> npm run test:mock                       # toda la HU
   HU=<ID> TAGS="@TC-<ID>-NNN" npm run test:mock                    # un caso
   ```
   **No borres nada hasta que el QA confirme.** Con su confirmación: **limpieza obligatoria**: detén cualquier servidor del mock, borra `Automation/.mock/<ID>/`, `.features-gen/`, `test-results/`, `playwright-report/` y `reports/` de esa ejecución, y confirma con `ls` que no quedó nada.
6. En `automation-impl.md` marca esos casos como **"validado contra mock — pendiente app real"**. Casos que dependen del backend real (correo enviado, hash en BD, datos de servicios externos) quedan **pendientes**, no se simulan como aprobados. Cuando exista la URL, `qa-healer` re-ejecuta contra la app real y ajusta localizadores.
