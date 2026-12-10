import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://127.0.0.1:4199", trace: "retain-on-failure", reducedMotion: "reduce" },
  projects: [
    { name: "chromium", use: {
      ...devices["Desktop Chrome"],
      launchOptions: process.env.KLIP_CHROMIUM_PATH ? { executablePath: process.env.KLIP_CHROMIUM_PATH } : undefined,
    } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 4199",
    url: "http://127.0.0.1:4199",
    reuseExistingServer: false,
  },
});
