import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:3217",
    trace: "retain-on-failure",
    viewport: { width: 1366, height: 900 },
  },
  webServer: {
    env: { CAMPAIGNIQ_ACCESS_MODE: "local" },
    command:
      "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3217",
    url: "http://127.0.0.1:3217",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
