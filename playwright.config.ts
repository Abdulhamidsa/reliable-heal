import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  retries: 0,
  workers: 1,
  reporter: "list",
  webServer: {
    command: "npm run demo",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
  use: {
    browserName: "chromium",
    trace: "retain-on-failure",
    baseURL: "http://127.0.0.1:4173",
  },
});
