import { defineConfig, triggers } from "cf/config";

// Read by @astrojs/cloudflare (through @cloudflare/vite-plugin) at build time
// and by the `cf` CLI when uploading. Replaces wrangler.jsonc.
export default defineConfig({
  worker: {
    compatibilityDate: "2026-01-07",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    name: "graphqlweekly-cms",
    observability: {
      enabled: true,
    },
    previewUrls: true,
    triggers: [
      triggers.fetch({
        pattern: "cms.graphqlweekly.com/*",
        zone: "graphqlweekly.com",
      }),
    ],
    workersDev: true,
  },
});
