# Instalación y puesta en marcha

Guía para dejar AIQE funcionando desde cero. Tiempo estimado: 10 minutos.

## 1. Requisitos

| Requisito                      | Versión                                                                         | Verificar                                                                               |
| ------------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Python                         | 3.9 o superior (sin dependencias externas)                                       | Mac/Linux: `python3 --version` · Windows: `python --version` o `py -3 --version` |
| Git                            | cualquiera                                                                       | `git --version`                                                                       |
| Cliente de IA (uno o ambos)    | VS Code con **GitHub Copilot Chat** (modo Agent) y/o **Claude Code** | —                                                                                      |
| Acceso a Jira y/o Azure DevOps | Solo si vas a traer HU automáticamente                                          | —                                                                                      |
| Node.js                        | LTS (20 o superior)                                                              | Solo para automatizar (`Automation/`): `node --version`                             |

No hay que instalar paquetes de Python (`pip install` no es necesario). Para la automatización se instalan dependencias de Node dentro de `Automation/` (sección 6.1).

### Si no tienes Python o Node.js

Descarga siempre la versión vigente desde la página oficial (no hace falta fijar un número de versión):

| Herramienta                          | Descarga                                                                        | Notas                                                                                                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Python** (obligatorio)       | [https://www.python.org/downloads/](https://www.python.org/downloads/)           | Usa el botón de descarga que muestra la página (última versión estable). En Windows marca **"Add python.exe to PATH"** en el instalador. En Mac también puedes usar `brew install python`.      |
| **Node.js** (para automatizar) | [https://nodejs.org/es/download](https://nodejs.org/es/download)                 | Elige la versión **LTS**. Lo usan el framework `Automation/` (Playwright) y el MCP de Playwright; también Claude Code si lo instalas con npm. Verifica con `node --version` y `npm --version`. |
| Git                                  | [https://git-scm.com/downloads](https://git-scm.com/downloads)                   | Necesario para clonar el repositorio.                                                                                                                                                                        |
| VS Code                              | [https://code.visualstudio.com/download](https://code.visualstudio.com/download) | Si usarás GitHub Copilot Chat.                                                                                                                                                                              |

Después de instalar, **cierra y vuelve a abrir la terminal** y verifica las versiones con los comandos de la tabla anterior.

## 2. Clonar el proyecto

```bash
git clone https://github.com/jorgepazdiaz/AGENTQE.git
cd AGENTQE
```

## 2.1 Mac / Linux o Windows

El proyecto funciona igual en ambos sistemas. Solo cambian dos comandos:

|                 | Mac / Linux              | Windows                                                                 |
| --------------- | ------------------------ | ----------------------------------------------------------------------- |
| Ejecutar Python | `python3`              | `python` o `py -3`                                                  |
| Copiar `.env` | `cp .env.example .env` | PowerShell: `cp .env.example .env` · CMD: `copy .env.example .env` |

**En Windows, todos los comandos de esta guía y del README que empiezan con `python3` se escriben con `python` (o `py -3`).** Ejemplo: `python tools/history.py lookup backlog/PROJ-123.md`.

Los agentes (Claude Code y Copilot) ejecutan los comandos como `python3 ...`. En Windows, para que funcionen, crea el alias una vez en PowerShell:

```powershell
Set-Alias python3 python
```

(para dejarlo permanente, agrégalo a tu perfil: `notepad $PROFILE`). Si Python se instaló desde python.org, marca "Add python.exe to PATH" en el instalador. Si `python` abre la tienda de Microsoft, desactiva los alias en *Configuración → Aplicaciones → Alias de ejecución de aplicaciones* o usa `py -3`.

## 3. Verificar la instalación

```bash
python3 -m unittest discover -s tests
```

Debe terminar con `OK`. Si falla, revisa la versión de Python.

## 4. Configurar credenciales (`.env`)

```bash
cp .env.example .env
```

Edita `.env` con tu editor. **Nunca** lo subas al repositorio (ya está en `.gitignore`) ni lo pegues en chats.

### Jira Cloud

1. Crea un API token en [https://id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens).
2. Completa:
   ```
   AIQE_SOURCE=jira
   JIRA_BASE_URL=https://tuempresa.atlassian.net
   JIRA_AUTH=basic
   JIRA_EMAIL=tu.correo@empresa.com
   JIRA_API_TOKEN=<token>
   ```

### Jira Server / Data Center

Usa un Personal Access Token: `JIRA_AUTH=bearer`, `JIRA_BASE_URL=https://jira.tuempresa.com` y `JIRA_API_TOKEN=<PAT>` (`JIRA_EMAIL` no se usa).

### Azure DevOps

1. En Azure DevOps: *User settings → Personal access tokens → New token*, con permiso **Work Items: Read**.
2. Completa:
   ```
   AIQE_SOURCE=ado
   ADO_ORG_URL=https://dev.azure.com/tuorganizacion
   ADO_PROJECT=NombreDelProyecto
   ADO_PAT=<token>
   ```

### Xray Cloud (para publicar casos de prueba)

1. En Jira: *Apps → Xray → Settings → API Keys → Create API Key*; copia el Client Id y el Client Secret.
2. Completa en `.env` (además de las credenciales de Jira):
   ```
   XRAY_CLIENT_ID=<id>
   XRAY_CLIENT_SECRET=<secret>
   XRAY_BASE_URL=https://xray.cloud.getxray.app    # EU: https://eu.xray.cloud.getxray.app
   XRAY_PROJECT=NOVUS                              # proyecto donde se crean los Test (opcional)
   ```
3. Tu Jira debe tener el tipo de issue **Test** (lo crea Xray) y el tipo de enlace **Test**. Si los renombraste, ajusta `XRAY_TEST_ISSUETYPE` y `XRAY_LINK_TYPE`.
4. La cuenta de Jira (email + token) necesita permiso para crear issues y enlaces en ese proyecto.

### Opcional

`JIRA_AC_FIELD=customfield_XXXXX` si los criterios de aceptación están en un campo personalizado y no dentro de la descripción.

## 5. Probar la conexión

```bash
python3 tools/fetch_hu.py PROJ-123     # Jira  → backlog/PROJ-123.md
python3 tools/fetch_hu.py 4567         # Azure DevOps → backlog/ADO-4567.md
```

Salida esperada: `✔ backlog/<ID>.md`. Si repites el comando sin que la HU cambie: `= ... (sin cambios)`.

### Verificar Jira rápido (también al renovar el token)

Cuando actualices `JIRA_API_TOKEN` en `.env` (token nuevo, vencido o revocado), valida la conexión con esta llamada de solo lectura; no imprime credenciales:

```bash
python3 -I -c "
import sys; sys.path.insert(0,'tools')
import env, net
env.load_env()
d = net.request_json('GET', net.jira_base()+'/rest/api/2/myself', net.jira_headers())
print('OK:', d.get('displayName'))
"
```

Salida esperada: `OK: <tu nombre>`. Si falla con `HTTP 401`, revisa el token y el email (ver sección 8). Esto valida las credenciales, no el acceso a un proyecto concreto: para eso usa `fetch_hu.py` con una HU real.

## 6. Generar la configuración de los agentes

```bash
python3 tools/sync_agents.py
```

Genera `.github/` (Copilot) y `.claude/` + `CLAUDE.md` (Claude Code) a partir de `agents/` y `context/`. Repite este paso cada vez que edites esas carpetas.

## 6.1 Framework de automatización (Playwright)

Solo si vas a automatizar casos:

```bash
cd Automation
npm install
npx playwright install            # navegadores (chromium, firefox, webkit)
cp .env.example .env.dev          # completa BASE_URL, DB_PATH y API_BASE_URL (no se versiona; también .env.qa / .env.prod)
npx tsc --noEmit                  # debe terminar sin errores
cd ..
```

- **MCP de Playwright**: ya está declarado en `.mcp.json` (Claude Code) y `.vscode/mcp.json` (Copilot). En Claude Code reinicia la sesión y apruébalo en `/mcp` (servidor `playwright-test`); en VS Code acepta iniciar el servidor cuando lo pida.
- **Sin URL de la app todavía**: no completes `BASE_URL`; `qa-automation` ofrecerá el **modo mock**.
- **Usar tu framework original** en otra ruta: `export AUTOMATION_REPO=/ruta/al/framework` antes de abrir el cliente.

## 7. Usar los agentes

**GitHub Copilot (VS Code):** abre la carpeta, abre Copilot Chat, elige modo **Agent** y escribe `/analizar-hu`, `/traer-hu`, `/generar-spec`, `/revisar-spec`, `/estrategia-qa`, `/revisar-qa`, `/disenar-casos`, `/refinar-casos`, `/automatizacion`, `/automatizar-web`, `/automatizar-api`, `/autocorregir-scripts`, `/publicar-xray` o `/flujo-completo`. También puedes elegir un agente (`hu-analyst`, etc.) en el selector.

**Claude Code:** ejecuta `claude` en la carpeta del proyecto y pide, por ejemplo: *"Analiza backlog/PROJ-123.md con hu-analyst"*.

Flujo típico:

1. `fetch_hu.py PROJ-123` → trae la HU.
2. Pedir el análisis → el agente consulta `history/` primero y devuelve ambigüedades, CA propuestos y preguntas para el PO.
3. Registrar respuestas del PO: `python3 tools/history.py answer PROJ-123 Q1 "respuesta"`.
4. Corregir la HU en Jira, volver a traerla y pedir el análisis: solo se evalúa lo que cambió.
5. Con la HU lista: spec → revisión → **aprobación humana** (`history.py approve PROJ-123 spec --by "Nombre"`) → estrategia QA → aprobación → casos y data → revisión.
6. **Refinar casos** con `test-case-refiner`: te pregunta qué casos tienen diferencias y qué campo cambiar, muestra antes/después, aplica y te pide la aprobación de `test-cases`.
7. **Manual vs automatizado** con `automation-strategist` → aceptas la propuesta (`testcases/<ID>/automation.md`).
8. **Automatizar** con `qa-automation` (web y/o API). Sin URL: modo mock → ejecutas tú con los comandos que te da → confirmas → se borra el mock.
9. Si los scripts fallan por cambios de la app: `qa-healer`.
10. Publicar en Xray (primero simulación, luego `--apply`). Ver README.

## 8. Solución de problemas

| Síntoma                                                           | Causa probable                                             | Solución                                                                                 |
| ------------------------------------------------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `python3` no se reconoce (Windows)                               | Windows usa `python` o `py -3`                         | Ver sección 2.1                                                                          |
| `Faltan variables en .env`                                       | Variable vacía o `.env` ausente                         | Revisa `.env.example`; el archivo debe estar en la raíz                                |
| `HTTP 401`                                                       | Token o email incorrecto/expirado                          | Regenera el token; en Jira Cloud el email debe ser el de la cuenta                        |
| `HTTP 403`                                                       | Sin permisos sobre el proyecto/work item                   | Pide acceso o revisa el alcance del PAT                                                   |
| `HTTP 404`                                                       | ID inexistente o sin acceso                                | Verifica la clave y el proyecto (`ADO_PROJECT`)                                         |
| `No se pudo conectar`                                            | URL base errónea, VPN o proxy                             | Revisa `JIRA_BASE_URL` / `ADO_ORG_URL` y tu red                                       |
| Una clave `ADO-12` se trata como Azure DevOps                    | Prefijo ambiguo                                            | Usa `--source jira`                                                                     |
| Copilot no muestra los agentes/prompts                             | No se sincronizó o falta modo Agent                       | Ejecuta `sync_agents.py` y recarga VS Code                                              |
| `catalog` dice `ERROR (catálogo de Xray NO consultado)`       | Tipo de issue `Test` no existe o proyecto incorrecto     | Revisa `XRAY_PROJECT` y `XRAY_TEST_ISSUETYPE`                                         |
| `publish` dice que la compuerta no está OK                      | Etapa sin aprobar o artefacto cambiado después de aprobar | Revisa y aprueba otra vez con `history.py approve`                                      |
| `Falta la variable de entorno "BASE_URL"` al ejecutar Playwright | No existe `Automation/.env.<ENV>`                        | Créalo desde `.env.example` o pasa `BASE_URL=… DB_PATH=…` en la línea de comando  |
| El agente dice que el MCP de Playwright no está disponible        | Servidor no aprobado o sesión sin reiniciar               | Reinicia Claude Code y aprueba `playwright-test` en `/mcp`; revisa `node --version` |
| `bddgen` falla con "Missing step definition" o pasos duplicados  | Paso del feature sin step o definido dos veces             | Revisa `tests/steps/`; nunca edites `.features-gen/`                                  |
| `approve … test-cases` rechazado tras refinar                   | `review.md` quedó en CHANGES_REQUESTED                  | Vuelve a ejecutar `qa-reviewer` (etapa test-cases)                                      |
| Error de herramientas en agentes de Copilot                        | Nombres de tools distintos en tu versión                  | Ajusta `COPILOT_TOOLS` en `tools/sync_agents.py` y sincroniza                         |

## 9. Seguridad

- `.env`, `backlog/`, `history/` y `specs/` están en `.gitignore` (salvo la HU de ejemplo): contienen datos de tu empresa.
- Si el repositorio es público, no quites esas reglas.
- Si un token se expone, revócalo y crea otro.
- `Automation/.env.dev|qa|prod` y `Automation/.mock/` no se versionan; los agentes nunca leen ni editan `.env*`.
