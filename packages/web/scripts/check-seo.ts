#!/usr/bin/env bun
/* eslint-disable no-console */
/**
 * @file Fails the build when built pages lose the basics search engines and agents rely on:
 * one <title> (unique per page), a meta description, a self-referencing canonical,
 * exactly one <h1>, alt text on every <img>, and JSON-LD that parses.
 *
 * Usage: bun scripts/check-seo.ts   (after `astro build`)
 */
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SITE = "https://www.graphqlweekly.com";
const DIST = fileURLToPath(
  new URL("../.cloudflare/output/v1/workers/default/assets", import.meta.url),
);

const errors: string[] = [];

function report(path: string, message: string) {
  errors.push(`${path}: ${message}`);
}
const titles = new Map<string, string[]>();
let pages = 0;

const allFiles = await readdir(DIST, { recursive: true });
const files = allFiles
  .filter((file) => file === "index.html" || file.endsWith("/index.html"))
  .sort();

for (const file of files) {
  const path = `/${file.replace(/index\.html$/, "")}`;
  const html = await readFile(`${DIST}/${file}`, "utf8");
  const fail = report.bind(null, path);
  pages++;

  const titleTags = [...html.matchAll(/<title>([^<]*)<\/title>/g)];
  if (titleTags.length === 1) {
    const title = titleTags[0][1].trim();
    titles.set(title, [...(titles.get(title) ?? []), path]);
  } else {
    fail(`expected 1 <title>, found ${titleTags.length}`);
  }

  if (!/<meta name="description" content="[^"]+"/.test(html)) {
    fail("missing meta description");
  }

  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
  if (canonical !== SITE + path) {
    fail(`canonical is ${canonical ?? "missing"}, expected ${SITE + path}`);
  }

  const h1s = html.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1s !== 1) fail(`expected 1 <h1>, found ${h1s}`);

  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt="/.test(img)) fail(`<img> without alt: ${img.slice(0, 120)}`);
  }

  for (const [, json] of html.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  )) {
    try {
      JSON.parse(json);
    } catch {
      fail("JSON-LD does not parse");
    }
  }
}

for (const [title, paths] of titles) {
  if (paths.length > 1) {
    errors.push(`duplicate <title> "${title}" on ${paths.join(", ")}`);
  }
}

if (pages === 0)
  errors.push(`no pages found in ${DIST}; run astro build first`);

if (errors.length > 0) {
  console.error(`SEO check failed (${errors.length} problems):`);
  for (const error of errors.slice(0, 50)) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`SEO check passed for ${pages} pages.`);
