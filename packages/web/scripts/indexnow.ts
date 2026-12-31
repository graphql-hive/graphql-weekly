#!/usr/bin/env bun
/* eslint-disable no-console */
/**
 * @file Tells IndexNow (Bing, Yandex, Seznam, Naver, …) which pages changed in a deploy.
 *
 * Usage (in CI, around the production deploy):
 *   bun scripts/indexnow.ts snapshot   # before deploy: save the live sitemap
 *   bun scripts/indexnow.ts submit     # after deploy: submit pages that are new or whose <lastmod> changed
 *   bun scripts/indexnow.ts submit --dry-run   # print what would be submitted
 *
 * Never fails the build: every error is logged and the script exits 0.
 * The key is public by design; IndexNow verifies it at /<key>.txt.
 */
import { access, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SITE = "https://www.graphqlweekly.com";
const KEY = "b99c594184de334a6834d99677fd85fb";
const SNAPSHOT = fileURLToPath(
  new URL("../.indexnow-live-sitemap.xml", import.meta.url),
);
const BUILT_SITEMAP = fileURLToPath(
  new URL(
    "../.cloudflare/output/v1/workers/default/assets/sitemap-0.xml",
    import.meta.url,
  ),
);

function parseSitemap(xml: string): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(block)?.[1];
    const lastmod = /<lastmod>([^<]+)<\/lastmod>/.exec(block)?.[1] ?? "";
    if (loc) entries.set(loc, lastmod);
  }
  return entries;
}

async function snapshot() {
  const res = await fetch(`${SITE}/sitemap-0.xml`);
  if (!res.ok) throw new Error(`live sitemap: HTTP ${res.status}`);
  await writeFile(SNAPSHOT, await res.text());
  console.log(`Saved live sitemap to ${SNAPSHOT}`);
}

async function submit() {
  const hasSnapshot = await access(SNAPSHOT).then(
    () => true,
    () => false,
  );
  if (!hasSnapshot) {
    console.log("No snapshot of the live sitemap; skipping IndexNow.");
    return;
  }
  const live = parseSitemap(await readFile(SNAPSHOT, "utf8"));
  const built = parseSitemap(await readFile(BUILT_SITEMAP, "utf8"));

  const changed = [...built]
    .filter(([url, lastmod]) => live.get(url) !== lastmod)
    .map(([url]) => url);

  if (changed.length === 0) {
    console.log("IndexNow: no new or changed pages.");
    return;
  }

  if (process.argv.includes("--dry-run")) {
    console.log(
      `IndexNow (dry run): would submit ${changed.length} URL(s)`,
      changed.slice(0, 20),
    );
    return;
  }

  const res = await fetch("https://api.indexnow.org/indexnow", {
    body: JSON.stringify({
      host: new URL(SITE).host,
      key: KEY,
      keyLocation: `${SITE}/${KEY}.txt`,
      urlList: changed.slice(0, 10_000),
    }),
    headers: { "Content-Type": "application/json; charset=utf-8" },
    method: "POST",
  });
  console.log(
    `IndexNow: submitted ${changed.length} URL(s), HTTP ${res.status}`,
    changed.slice(0, 20),
  );
}

const command = process.argv[2];
try {
  if (command === "snapshot") await snapshot();
  else if (command === "submit") await submit();
  else console.log("Usage: indexnow.ts snapshot|submit");
} catch (error) {
  console.warn("IndexNow step failed (not failing the deploy):", error);
}
