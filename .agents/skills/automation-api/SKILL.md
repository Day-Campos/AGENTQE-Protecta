---
name: automation-api
description: Automatiza casos de prueba de API/servicio con Playwright (APIRequestContext) + playwright-bdd en el framework base, con clientes por recurso y validación de contrato contra api.yaml. Úsala cuando automation.md marca un caso con nivel API.
---
<!-- GENERADO por tools/sync_agents.py - editar agents/ o context/, no este archivo -->

# Skill · Automatización de API (Playwright request + BDD)

Lee `context/automation.md`. Insumos: `testcases/<ID>/cases.json`, `testcases/<ID>/automation.md` (solo casos `Automatizar` con nivel API), `specs/<ID>/api.yaml` (rutas, métodos, campos, códigos de error).

## Pasos
1. **Capa API** (en `Automation/` ya existe `tests/api/base.client.ts` y `apiBaseUrl` en `environment.ts`; créalos solo si usas la ruta alternativa y no existen):
   - `tests/api/base.client.ts`:
     ```ts
     import { APIRequestContext, APIResponse } from '@playwright/test';
     export class BaseClient {
       constructor(protected readonly request: APIRequestContext, protected readonly baseUrl: string) {}
       protected get(path: string, opts = {}): Promise<APIResponse> { return this.request.get(`${this.baseUrl}${path}`, opts); }
       protected post(path: string, data: unknown, opts = {}): Promise<APIResponse> { return this.request.post(`${this.baseUrl}${path}`, { data, ...opts }); }
       // put/patch/delete con el mismo patrón
     }
     ```
   - En `tests/support/environment.ts` agrega `apiBaseUrl: requerirVariable('API_BASE_URL')` (y token si aplica). **No edites los `.env*`**: dile al QA qué variables debe agregar en `.env.dev/.qa/.prod`.
2. **Cliente por recurso** `tests/api/clients/<recurso>.client.ts` que extiende `BaseClient`, con un método por operación de `api.yaml` (`crearX`, `obtenerX`…) que devuelve el `APIResponse`. Tipos de request/response en `tests/api/types/<recurso>.types.ts`, tomados de los `schemas` de `api.yaml`.
3. **Fixture**: registra `<recurso>Client: async ({ request }, use) => use(new <Recurso>Client(request, environment.apiBaseUrl))`. Usa la fixture `request` (no `page`) para que no se abra navegador.
4. **Evidencia**: la captura de pantalla por paso ya excluye `@api` (`AfterStep({ tags: 'not @api' })`); en tus steps adjunta request/response con `$testInfo.attach` (JSON).
5. **Feature** `tests/features/<flujo>/<funcionalidad>.api.feature` y **steps** `tests/steps/<flujo>.api.steps.ts` (si existen, agrega/reutiliza), con `@<flujo> @api` en la línea `Feature` y `@<HU> @TC-…` + `@smoke`/`@regresion` en cada escenario. Actualiza `Automation/flujos.md`. Guarda la respuesta en una variable del step file o en una fixture de contexto.
6. **Aserciones**: código HTTP exacto, campos y tipos del esquema, mensajes de error del contrato, y que no se expongan datos sensibles. Casos de límites/partición como `Scenario Outline` con `Examples` desde `data`.
7. **Verifica**: `npx tsc --noEmit` y `npx bddgen --tags "@<HU> and @api"`. Ejecuta `npx playwright test --grep "@<HU>.*@api|@api.*@<HU>"` solo si el QA lo autoriza.
