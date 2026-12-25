import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Headless Chromium on CI has no GPU. These flags let Chromium fall back to the
// SwiftShader software renderer so the WebGL scene runs in tests. The app
// reports that renderer as software WebGL, and the real GPU path stays untested here.
const softwareWebgl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    launchOptions: { args: softwareWebgl },
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: `http://127.0.0.1:${PORT}/santa-tracker/`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
