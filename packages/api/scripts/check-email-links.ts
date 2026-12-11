#!/usr/bin/env bun
/* eslint-disable no-console */
/**
 * @file Renders the newsletter (regular + Foundation edition) from the fixture
 * issue, extracts every link and image URL, and checks each one responds with
 * a 2xx/3xx status. Uses the network, so it is not part of `bun run test`.
 *
 * Usage:
 *   bun run check:email-links
 *
 * Sites that block automated requests (401/403/429/999) are reported as
 * warnings, not failures. Exits 1 if any URL is unreachable or returns 4xx/5xx.
 */

import { render } from 'react-email'

import { Newsletter } from '../src/email'
import { issue399 } from '../src/email/templates/newsletter.fixture'

const BOT_BLOCKED = new Set([401, 403, 429, 999])
const TIMEOUT_MS = 15_000

function decode(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
}

export function extractUrls(html: string): string[] {
  const urls = new Set<string>()
  for (const [, url] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    urls.add(decode(url))
  }
  for (const [, url] of html.matchAll(/url\((?:&quot;|['"])?([^)'"&]+)/g)) {
    urls.add(decode(url))
  }
  return [...urls].filter((url) => /^https?:\/\//.test(url))
}

async function check(url: string): Promise<{ note?: string; status: number }> {
  const init = {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; email-link-check)' },
    redirect: 'follow' as const,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }
  let response = await fetch(url, { ...init, method: 'HEAD' })
  // Some servers reject HEAD; retry with GET.
  if (response.status >= 400) {
    response = await fetch(url, { ...init, method: 'GET' })
  }
  await response.body?.cancel()
  return {
    note: response.url === url ? undefined : `-> ${response.url}`,
    status: response.status,
  }
}

async function main() {
  const htmls = await Promise.all([
    render(Newsletter(issue399)),
    render(Newsletter({ ...issue399, isFoundationEdition: true })),
  ])
  const urls = [...new Set(htmls.flatMap(extractUrls))].sort()
  console.log(`Checking ${urls.length} URLs...\n`)

  let failures = 0
  let warnings = 0
  await Promise.all(
    urls.map(async (url) => {
      try {
        const { note, status } = await check(url)
        if (status < 400) {
          console.log(`ok   ${status} ${url} ${note ?? ''}`)
        } else if (BOT_BLOCKED.has(status)) {
          warnings++
          console.log(`warn ${status} ${url} (likely bot-blocked)`)
        } else {
          failures++
          console.log(`FAIL ${status} ${url}`)
        }
      } catch (error) {
        failures++
        console.log(`FAIL ---  ${url} (${(error as Error).message})`)
      }
    }),
  )

  console.log(
    `\n${urls.length} checked, ${failures} failed, ${warnings} warnings`,
  )
  if (failures > 0) process.exit(1)
}

if (import.meta.main) {
  await main()
}
