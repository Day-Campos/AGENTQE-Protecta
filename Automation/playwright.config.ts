import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig, cucumberReporter } from 'playwright-bdd';
import { resolve } from 'node:path';
import { environment } from './tests/support/environment';

// Reporter oficial (HTML + PDF + JSON con el diseño de pdf-report-kit/example)
const reportKit = resolve(__dirname, '../pdf-report-kit/reporter.cjs');

const testDir = defineBddConfig({
  features: 'tests/features/**/*.feature',
  steps: [
    'tests/steps/**/*.ts',
    'tests/fixtures/**/*.ts',
    'tests/support/**/*.ts',
  ],
});

export default defineConfig({
  testDir,

  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // SCTR-1 (@SCTR-1) crea cotizaciones reales: su feature fuerza 0 reintentos (@retries:0) y orden en serie
  // (@mode:default). Para correrla sola, en 1 worker y solo en chromium: `npm run test:sctr`.
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    cucumberReporter('json', {
      outputFile: 'reports/json/cucumber-report.json',
      skipAttachments: false,
    }),
    [reportKit, {
      projectName: 'SCTR',
      projectType: 'web',
      outputDir: resolve(__dirname, 'reports'),
    }],
  ],


  use: {
    baseURL: environment.baseUrl,
    trace: 'on-first-retry',
    headless: false,
    screenshot: 'only-on-failure',

  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    /*{
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },*/
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      // SCTR-1 solo en chromium: otro navegador duplicaría las cotizaciones reales.
      grepInvert: /@SCTR-1|@SCTR-GENERAL/,
    },
  ],
});