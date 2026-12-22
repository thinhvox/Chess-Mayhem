import { defineConfig, devices } from '@playwright/test';

// E2E (PLAN-M3 M3.6). Two modes:
// - default: starts the API server (fresh database `chess_e2e`) and the Vite dev server itself;
// - E2E_BASE_URL=http://localhost:8080: runs against an already running stack (docker compose up).
const external = process.env.E2E_BASE_URL;
const baseURL = external ?? 'http://localhost:5180';
// Uses a browser already installed on the machine (no download): Edge on Windows, Chrome
// elsewhere (GitHub's Ubuntu runners ship it). E2E_CHANNEL overrides, e.g. "chromium".
const channel = process.env.E2E_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : 'chrome');

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    ...(channel === 'chromium' ? {} : { channel }),
  },
  projects: [{ name: 'chromium' }],
  ...(external
    ? {}
    : {
        webServer: [
          {
            command: 'npx tsx e2e/start-server.ts',
            url: 'http://127.0.0.1:3100/api/v1/healthz',
            reuseExistingServer: false,
            timeout: 60_000,
            stdout: 'pipe',
          },
          {
            command: 'npm run dev -w @chess/web -- --port 5180 --strictPort',
            url: 'http://localhost:5180',
            reuseExistingServer: false,
            timeout: 60_000,
            env: { API_URL: 'http://127.0.0.1:3100' },
          },
        ],
      }),
});
