import { test as base, createBdd } from 'playwright-bdd';
import { EvidenceRecorder } from '../support/evidence.recorder';
import { CsvDataProvider } from '../support/data/csv.provider';
import { DatabaseDataProvider } from '../support/data/database.provider';
import { ServiciosExternosStub } from '../support/mocks/servicios-externos.stub';
import { LoginPage } from '../pages/login.page';
import { ConsultaPage } from '../pages/consulta.page';
import { ResultadosPage } from '../pages/resultados.page';
import { AutenticacionFlow } from '../flows/autenticacion.flow';
import { BusquedaFlow } from '../flows/busqueda.flow';
import { ExportacionFlow } from '../flows/exportacion.flow';
import { SctrLoginPage } from '../pages/sctr-login.page';
import { SctrMenuPage } from '../pages/sctr-menu.page';
import { SctrCotizadorPage } from '../pages/sctr-cotizador.page';
import { DialogoPage } from '../pages/common/dialogo.page';
import { CotizacionSctrFlow } from '../flows/cotizacion-sctr.flow';
import { SctrGeneralFlow } from '../flows/sctr-general.flow';
import { SctrEmisionFlow } from '../flows/sctr-emision.flow';

// Registra aquí, por secciones, cada Page Object, flujo y cliente de API nuevo.
type MisFixtures = {
  // ---------- Pages ----------
  loginPage: LoginPage;
  consultaPage: ConsultaPage;
  resultadosPage: ResultadosPage;
  sctrLoginPage: SctrLoginPage;
  sctrMenuPage: SctrMenuPage;
  sctrCotizadorPage: SctrCotizadorPage;
  dialogoPage: DialogoPage;
  // ---------- Flows ----------
  autenticacionFlow: AutenticacionFlow;
  busquedaFlow: BusquedaFlow;
  exportacionFlow: ExportacionFlow;
  cotizacionSctrFlow: CotizacionSctrFlow;
  sctrGeneralFlow: SctrGeneralFlow;
  sctrEmisionFlow: SctrEmisionFlow;
  // ---------- API clients ----------
  // ---------- Soporte ----------
  serviciosExternosStub: ServiciosExternosStub;
  evidenceRecorder: EvidenceRecorder;
  csvDataProvider: CsvDataProvider;
  databaseDataProvider: DatabaseDataProvider;
};

export const test = base.extend<MisFixtures>({
  // ---------- Pages ----------
  loginPage: async ({ page }, use) => { await use(new LoginPage(page)); },
  consultaPage: async ({ page }, use) => { await use(new ConsultaPage(page)); },
  resultadosPage: async ({ page }, use) => { await use(new ResultadosPage(page)); },
  sctrLoginPage: async ({ page }, use) => { await use(new SctrLoginPage(page)); },
  sctrMenuPage: async ({ page }, use) => { await use(new SctrMenuPage(page)); },
  sctrCotizadorPage: async ({ page }, use) => { await use(new SctrCotizadorPage(page)); },
  dialogoPage: async ({ page }, use) => { await use(new DialogoPage(page)); },
  // ---------- Flows ----------
  autenticacionFlow: async ({ page }, use) => { await use(new AutenticacionFlow(page)); },
  busquedaFlow: async ({ page }, use) => { await use(new BusquedaFlow(page)); },
  exportacionFlow: async ({ page }, use) => { await use(new ExportacionFlow(page)); },
  cotizacionSctrFlow: async ({ page }, use) => { await use(new CotizacionSctrFlow(page)); },
  sctrGeneralFlow: async ({ page }, use) => { await use(new SctrGeneralFlow(page)); },
  sctrEmisionFlow: async ({ page }, use) => { await use(new SctrEmisionFlow(page)); },
  // ---------- API clients ----------
  // scopusClient: async ({ request }, use) => { await use(new ScopusClient(request, environment.apiBaseUrl)); },
  // ---------- Soporte ----------
  serviciosExternosStub: async ({ page }, use) => { await use(new ServiciosExternosStub(page)); },
  evidenceRecorder: async ({}, use) => {
    await use(new EvidenceRecorder());
  },
  csvDataProvider: async ({}, use) => {
    await use(new CsvDataProvider());
  },
  databaseDataProvider: async ({}, use) => {
    const provider = new DatabaseDataProvider();
    await use(provider);
    provider.cerrar();
  },
});

export const { Given, When, Then } = createBdd(test);
