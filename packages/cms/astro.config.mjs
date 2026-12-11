import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  adapter: cloudflare({
    imageService: "compile",
  }),
  integrations: [react()],
  output: "server",
  server: { port: 2016 },
  // Auth is handled by better-auth, not Astro sessions. Without this,
  // @astrojs/cloudflare adds a SESSION KV binding that Wrangler would
  // auto-provision on deploy.
  session: false,
  vite: {
    plugins: [tailwindcss()],
  },
});
