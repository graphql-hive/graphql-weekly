/**
 * Spam protection for the public (unauthenticated) form mutations:
 * `createSubscriber` and `createSubmissionLink`.
 *
 * Checks, in order:
 * 1. Honeypot — a hidden form field that humans never fill in. If it has a
 *    value, the submission is dropped silently (the resolver returns a fake
 *    success, so bots learn nothing).
 * 2. Rate limiting — Workers Rate Limiting binding `FORM_RATE_LIMITER`, keyed
 *    by form + client IP (`CF-Connecting-IP`). No-op when the binding is
 *    missing, when there is no client IP, or in e2e tests.
 * 3. Cloudflare Turnstile — only when the `TURNSTILE_SECRET_KEY` secret is
 *    set. The token is verified with the siteverify endpoint.
 *
 * The web forms send the honeypot value and the Turnstile token in the
 * GraphQL request `extensions.spamProtection` field, so the public schema and
 * mutation arguments stay unchanged.
 */
import type { YogaInitialContext } from 'graphql-yoga'

import { GraphQLError } from 'graphql'

import type { GraphQLContext } from './worker'

export type PublicForm = 'createSubmissionLink' | 'createSubscriber'

export const TURNSTILE_SITEVERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify'

type SpamProtectionContext = GraphQLContext &
  Partial<Pick<YogaInitialContext, 'params' | 'request'>>

interface SpamProtectionExtension {
  honeypot?: unknown
  turnstileToken?: unknown
}

interface TurnstileVerifyResponse {
  'error-codes'?: string[]
  success: boolean
}

function getSpamProtectionExtension(
  ctx: SpamProtectionContext,
): SpamProtectionExtension {
  const value = ctx.params?.extensions?.spamProtection
  return value && typeof value === 'object'
    ? (value as SpamProtectionExtension)
    : {}
}

async function verifyTurnstileToken(
  secret: string,
  token: string,
  ip: string | null,
): Promise<boolean> {
  const body = new FormData()
  body.append('secret', secret)
  body.append('response', token)
  if (ip) body.append('remoteip', ip)
  try {
    const response = await fetch(TURNSTILE_SITEVERIFY_URL, {
      body,
      method: 'POST',
    })
    if (!response.ok) return false
    const outcome = (await response.json()) as TurnstileVerifyResponse
    return outcome.success === true
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Turnstile siteverify failed:', error)
    return false
  }
}

/**
 * Run the spam checks for a public form mutation.
 *
 * @returns `true` when the submission must be dropped silently (the resolver
 *   should return a fake success without writing anything).
 * @throws GraphQLError when the client is rate limited or fails Turnstile.
 */
export async function isSilentlyDroppedSubmission(
  ctx: SpamProtectionContext,
  form: PublicForm,
): Promise<boolean> {
  const { honeypot, turnstileToken } = getSpamProtectionExtension(ctx)

  if (typeof honeypot === 'string' && honeypot.trim() !== '') {
    return true
  }

  const ip = ctx.request?.headers.get('CF-Connecting-IP') ?? null
  const limiter = ctx.env.FORM_RATE_LIMITER

  if (limiter && ip && !ctx.env.E2E_TEST) {
    const { success } = await limiter.limit({ key: `${form}:${ip}` })
    if (!success) {
      throw new GraphQLError(
        'Too many requests. Please wait a minute and try again.',
        { extensions: { code: 'RATE_LIMITED', http: { status: 429 } } },
      )
    }
  }

  const secret = ctx.env.TURNSTILE_SECRET_KEY
  if (secret) {
    const valid =
      typeof turnstileToken === 'string' &&
      turnstileToken !== '' &&
      (await verifyTurnstileToken(secret, turnstileToken, ip))
    if (!valid) {
      throw new GraphQLError(
        'Bot verification failed. Please reload the page and try again.',
        { extensions: { code: 'TURNSTILE_FAILED', http: { status: 400 } } },
      )
    }
  }

  return false
}
