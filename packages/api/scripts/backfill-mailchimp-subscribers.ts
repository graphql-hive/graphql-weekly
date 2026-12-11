#!/usr/bin/env bun
/* eslint-disable no-console */
/**
 * @file One-off backfill: copies every D1 `Subscriber` row to the Mailchimp
 * newsletter list.
 *
 * Website sign-ups used to be stored only in D1 and never reached Mailchimp.
 * This upserts each of them with the same call `createSubscriber` now makes:
 * new members are added as "pending" (Mailchimp sends a confirmation email),
 * existing members keep their status (unsubscribed people stay unsubscribed).
 * Safe to re-run.
 *
 * Usage:
 *   bun run scripts/backfill-mailchimp-subscribers.ts --local --dry-run
 *   bun run scripts/backfill-mailchimp-subscribers.ts --remote --dry-run
 *   MAILCHIMP_API_KEY=... bun run scripts/backfill-mailchimp-subscribers.ts --remote
 *
 * Options:
 *   --local | --remote | --staging   which D1 database to read (exactly one)
 *   --dry-run                        list what would be sent; no Mailchimp calls
 *
 * Env:
 *   MAILCHIMP_API_KEY        required unless --dry-run
 *   MAILCHIMP_SERVER_PREFIX  optional, defaults to us13 (same as the worker)
 */

import { $, CryptoHasher } from 'bun'

import { upsertMailchimpMember } from '../src/services/mailchimp'

const DB_NAME = 'graphqlweekly'
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface SubscriberRow {
  email: string
  id: string
  name: string
}

const md5Hex = (input: string) =>
  new CryptoHasher('md5').update(input).digest('hex')

async function main() {
  const args = new Set(process.argv.slice(2))
  const isDryRun = args.has('--dry-run')
  const isRemote = args.has('--remote')
  const isLocal = args.has('--local')
  const isStaging = args.has('--staging')

  if ([isRemote, isLocal, isStaging].filter(Boolean).length !== 1) {
    console.error(
      'Usage: bun run scripts/backfill-mailchimp-subscribers.ts --local|--remote|--staging [--dry-run]',
    )
    process.exit(1)
  }

  const apiKey = process.env.MAILCHIMP_API_KEY
  if (!isDryRun && !apiKey) {
    console.error('MAILCHIMP_API_KEY is required (or pass --dry-run)')
    process.exit(1)
  }

  const wranglerFlags = isStaging
    ? ['--env', 'preview', '--remote']
    : isRemote
      ? ['--remote']
      : ['--local']
  const label = isStaging ? 'staging' : isRemote ? 'remote' : 'local'

  console.log(`Reading subscribers from ${label} D1...`)
  const result =
    await $`bunx wrangler d1 execute ${DB_NAME} ${wranglerFlags} --json --command=${'SELECT id, email, name FROM Subscriber'}`.quiet()
  const output = JSON.parse(result.stdout.toString()) as {
    results?: SubscriberRow[]
  }[]
  const rows = output[0]?.results ?? []

  // Deduplicate by Mailchimp's member key (lowercased email).
  const byEmail = new Map<string, SubscriberRow>()
  const invalid: SubscriberRow[] = []
  for (const row of rows) {
    const email = row.email.trim()
    if (!EMAIL_REGEX.test(email)) {
      invalid.push(row)
      continue
    }
    byEmail.set(email.toLowerCase(), { ...row, email })
  }
  const subscribers = [...byEmail.values()]

  console.log(
    `Found ${rows.length} rows: ${subscribers.length} unique valid emails, ${invalid.length} invalid, ${rows.length - subscribers.length - invalid.length} duplicates.`,
  )
  for (const row of invalid) {
    console.log(`  skipping invalid email: ${JSON.stringify(row.email)}`)
  }

  if (isDryRun) {
    for (const subscriber of subscribers) {
      console.log(
        `  [dry-run] would upsert ${subscriber.email} (${subscriber.name})`,
      )
    }
    console.log(
      `\nDry run: ${subscribers.length} members would be upserted. No Mailchimp calls made.`,
    )
    return
  }

  const config = {
    apiKey: apiKey!,
    serverPrefix: process.env.MAILCHIMP_SERVER_PREFIX,
  }
  let ok = 0
  const failures: { email: string; error: string }[] = []

  for (const [index, subscriber] of subscribers.entries()) {
    try {
      await upsertMailchimpMember(
        config,
        { email: subscriber.email, name: subscriber.name },
        md5Hex,
      )
      ok++
    } catch (error) {
      failures.push({ email: subscriber.email, error: String(error) })
    }
    if ((index + 1) % 50 === 0) {
      console.log(`  ${index + 1}/${subscribers.length}...`)
    }
  }

  console.log(`\nUpserted ${ok}/${subscribers.length} members.`)
  if (failures.length > 0) {
    console.log(`${failures.length} failed:`)
    for (const failure of failures) {
      console.log(`  ${failure.email}: ${failure.error}`)
    }
    process.exit(1)
  }
}

await main()
