import { defineConfig, devices } from '@playwright/test';
import path from 'path';

const API_BASE_URL = process.env.VITE_API_URL || 'http://localhost:3000/api';
const CLIENT_BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: CLIENT_BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm run start:test',
      cwd: path.resolve(import.meta.dirname, '../sgtr-fei-api'),
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        PORT: '3000',
      },
    },
    {
      command: 'npm run dev -- --mode test --port 5173 --strictPort',
      cwd: import.meta.dirname,
      url: CLIENT_BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        ...process.env,
        VITE_API_URL: API_BASE_URL,
      },
    },
  ],
});
