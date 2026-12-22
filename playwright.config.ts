import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: { channel: "chrome", baseURL: "http://127.0.0.1:4187" },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4187 --strictPort",
    url: "http://127.0.0.1:4187",
  },
});
