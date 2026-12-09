import { defineConfig, devices } from '@playwright/test';

// Runs the built content script in Chromium, Firefox and WebKit (Safari's engine).
// Build first: `npm run build`.
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://127.0.0.1:8080' },
  webServer: {
    command: 'python3 -m http.server 8080 --bind 127.0.0.1',
    url: 'http://127.0.0.1:8080/test-pages/',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
