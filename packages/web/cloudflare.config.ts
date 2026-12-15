import { defineConfig } from "cf/config";

// Read by @astrojs/cloudflare (through @cloudflare/vite-plugin) at build time
// and by the `cf` CLI when uploading. Replaces wrangler.jsonc.
export default defineConfig({
  worker: {
    assets: {
      // Serve 404.html (src/pages/404.astro) for unknown paths.
      notFoundHandling: "404-page",
    },
    compatibilityDate: "2026-01-07",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    name: "graphqlweekly-v2",
    observability: {
      enabled: true,
    },
  },
});
