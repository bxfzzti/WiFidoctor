import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  accountId: "YOUR_CLOUDFLARE_ACCOUNT_ID",
  worker: {
    name: "home-net-speedtest",
    entrypoint,
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    domains: [
      "speedtest.example.com",
      // Optional short aliases (stay on their own URL while consolidating SEO via canonical):
      // "wifi.example.com", "net.example.com", "speed.example.com", "ping.example.com",
    ],
    workersDev: true,
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.1 },
    },
  },
});
