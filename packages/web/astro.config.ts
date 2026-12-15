import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import { getAllIssues, getTopicUrlFriendly } from "./src/lib/api";

/** Map of page path -> date of its latest issue, for sitemap <lastmod>. */
async function getIssueDates(): Promise<Map<string, string | undefined>> {
  const { allIssues, topicsList } = await getAllIssues();
  return new Map([
    ["/", allIssues[0]?.date],
    ...allIssues.map((issue) => [`/issues/${issue.number}/`, issue.date]),
    ...Object.entries(topicsList).map(([title, links]) => [
      `/topic/${getTopicUrlFriendly(title)}/`,
      links[0]?.issueDate,
    ]),
  ] as [string, string | undefined][]);
}
let issueDates: Promise<Map<string, string | undefined>> | undefined;

export default defineConfig({
  // Worker settings live in cloudflare.config.ts.
  adapter: cloudflare({
    imageService: "compile",
  }),
  integrations: [
    react(),
    sitemap({
      async serialize(item) {
        issueDates ??= getIssueDates();
        const dates = await issueDates;
        const { pathname } = new URL(item.url);
        const date = dates.get(pathname);
        return date ? { ...item, lastmod: date } : item;
      },
    }),
  ],
  server: { port: 2015 },
  // We don't use Astro sessions. Without this, @astrojs/cloudflare adds a
  // SESSION KV binding that Wrangler would auto-provision on deploy.
  session: false,
  site: "https://www.graphqlweekly.com",
  vite: {
    plugins: [tailwindcss() as PluginOption],
  },
});

type AstroConfig = ReturnType<typeof defineConfig>;
type ViteConfig = Required<AstroConfig>["vite"];
type PluginOption = Required<ViteConfig>["plugins"][number];
