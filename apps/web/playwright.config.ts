import path from 'node:path';
import { defineConfig } from '@playwright/test';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(path.resolve(import.meta.dirname, '../..'));
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 180_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL, extraHTTPHeaders: { Origin: baseURL } },
  webServer: {
    // Production build by default (what the demo and deployment run; no dev live-reload). E2E_DEV=1 uses next dev.
    command: process.env.E2E_DEV ? `pnpm exec next dev --port ${PORT}` : `pnpm exec next build && pnpm exec next start --port ${PORT}`,
    url: `${baseURL}/api/v1/health`,
    reuseExistingServer: true,
    timeout: 420_000,
    env: { APP_BASE_URL: baseURL, AI_PROVIDER: process.env.E2E_AI_PROVIDER ?? 'mock' },
  },
});
