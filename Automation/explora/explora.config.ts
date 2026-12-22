import { defineConfig, devices } from '@playwright/test';
import { environment } from '../tests/support/environment';
export default defineConfig({
  testDir: '.', timeout: 10 * 60_000, workers: 1, retries: 0, reporter: 'list',
  use: { baseURL: environment.baseUrl, headless: false, actionTimeout: 30_000, navigationTimeout: 90_000, ...devices['Desktop Chrome'] },
});
