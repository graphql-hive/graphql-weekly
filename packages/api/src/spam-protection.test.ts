import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { GraphQLContext } from './worker'

import { createDb } from './db'
import {
  isSilentlyDroppedSubmission,
  TURNSTILE_SITEVERIFY_URL,
} from './spam-protection'
import worker from './worker'

// vitest.config.ts sets E2E_TEST for every test (for better-auth sign-up), but
// that flag turns rate limiting off. Unset it to test production behaviour.
const productionEnv = { ...env, E2E_TEST: undefined }

type Ctx = Parameters<typeof isSilentlyDroppedSubmission>[0]

function makeCtx({
  envOverrides = {},
  extensions,
  ip = '203.0.113.7',
}: {
  envOverrides?: Partial<GraphQLContext['env']>
  extensions?: Record<string, unknown>
  ip?: null | string
} = {}): Ctx {
  const headers = new Headers()
  if (ip) headers.set('CF-Connecting-IP', ip)
  return {
    db: createDb(env.graphqlweekly),
    env: {
      ...productionEnv,
      FORM_RATE_LIMITER: undefined,
      TURNSTILE_SECRET_KEY: undefined,
      ...envOverrides,
    },
    params: { extensions, query: '' },
    request: new Request('http://localhost/graphql', { headers }),
    user: null,
    waitUntil: vi.fn(),
  }
}

function fakeLimiter(success: boolean) {
  return { limit: vi.fn(async () => ({ success })) }
}

function mockSiteverify(body: unknown, status = 200) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json(body, { status }))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('isSilentlyDroppedSubmission', () => {
  it('passes when nothing is configured', async () => {
    await expect(
      isSilentlyDroppedSubmission(makeCtx(), 'createSubscriber'),
    ).resolves.toBe(false)
  })

  describe('honeypot', () => {
    it('drops submissions with a filled honeypot', async () => {
      const ctx = makeCtx({
        extensions: { spamProtection: { honeypot: 'https://spam.example' } },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubmissionLink'),
      ).resolves.toBe(true)
    })

    it('ignores an empty honeypot', async () => {
      const ctx = makeCtx({
        extensions: { spamProtection: { honeypot: '  ' } },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubmissionLink'),
      ).resolves.toBe(false)
    })
  })

  describe('rate limiting', () => {
    it('keys the limiter by form and client IP', async () => {
      const limiter = fakeLimiter(true)
      const ctx = makeCtx({ envOverrides: { FORM_RATE_LIMITER: limiter } })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubscriber'),
      ).resolves.toBe(false)
      expect(limiter.limit).toHaveBeenCalledWith({
        key: 'createSubscriber:203.0.113.7',
      })
    })

    it('rejects when the limit is exceeded', async () => {
      const ctx = makeCtx({
        envOverrides: { FORM_RATE_LIMITER: fakeLimiter(false) },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubscriber'),
      ).rejects.toMatchObject({
        extensions: { code: 'RATE_LIMITED', http: { status: 429 } },
      })
    })

    it('is a no-op without a client IP or in e2e tests', async () => {
      const limiter = fakeLimiter(false)
      await expect(
        isSilentlyDroppedSubmission(
          makeCtx({ envOverrides: { FORM_RATE_LIMITER: limiter }, ip: null }),
          'createSubscriber',
        ),
      ).resolves.toBe(false)
      await expect(
        isSilentlyDroppedSubmission(
          makeCtx({
            envOverrides: { E2E_TEST: 'true', FORM_RATE_LIMITER: limiter },
          }),
          'createSubscriber',
        ),
      ).resolves.toBe(false)
      expect(limiter.limit).not.toHaveBeenCalled()
    })

    it('does not consume the limit for honeypot hits', async () => {
      const limiter = fakeLimiter(false)
      const ctx = makeCtx({
        envOverrides: { FORM_RATE_LIMITER: limiter },
        extensions: { spamProtection: { honeypot: 'x' } },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubscriber'),
      ).resolves.toBe(true)
      expect(limiter.limit).not.toHaveBeenCalled()
    })
  })

  describe('turnstile', () => {
    const envOverrides = { TURNSTILE_SECRET_KEY: 'test-secret' }

    it('skips verification when no secret is configured', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch')
      await expect(
        isSilentlyDroppedSubmission(makeCtx(), 'createSubscriber'),
      ).resolves.toBe(false)
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('accepts a token that siteverify confirms', async () => {
      const fetchSpy = mockSiteverify({ success: true })
      const ctx = makeCtx({
        envOverrides,
        extensions: { spamProtection: { turnstileToken: 'good-token' } },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubmissionLink'),
      ).resolves.toBe(false)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
      const [url, init] = fetchSpy.mock.calls[0]
      expect(url).toBe(TURNSTILE_SITEVERIFY_URL)
      const body = init?.body as FormData
      expect(body.get('secret')).toBe('test-secret')
      expect(body.get('response')).toBe('good-token')
      expect(body.get('remoteip')).toBe('203.0.113.7')
    })

    it('rejects a token that siteverify refuses', async () => {
      mockSiteverify({
        'error-codes': ['invalid-input-response'],
        success: false,
      })
      const ctx = makeCtx({
        envOverrides,
        extensions: { spamProtection: { turnstileToken: 'bad-token' } },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubmissionLink'),
      ).rejects.toMatchObject({ extensions: { code: 'TURNSTILE_FAILED' } })
    })

    it('rejects a missing token without calling siteverify', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch')
      await expect(
        isSilentlyDroppedSubmission(
          makeCtx({ envOverrides }),
          'createSubscriber',
        ),
      ).rejects.toMatchObject({ extensions: { code: 'TURNSTILE_FAILED' } })
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('fails closed when siteverify is unreachable', async () => {
      vi.spyOn(console, 'error').mockImplementation(vi.fn())
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network'))
      const ctx = makeCtx({
        envOverrides,
        extensions: { spamProtection: { turnstileToken: 'token' } },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubscriber'),
      ).rejects.toMatchObject({ extensions: { code: 'TURNSTILE_FAILED' } })
    })

    it('fails closed on a siteverify HTTP error', async () => {
      mockSiteverify({ success: true }, 500)
      const ctx = makeCtx({
        envOverrides,
        extensions: { spamProtection: { turnstileToken: 'token' } },
      })
      await expect(
        isSilentlyDroppedSubmission(ctx, 'createSubscriber'),
      ).rejects.toMatchObject({ extensions: { code: 'TURNSTILE_FAILED' } })
    })
  })
})

async function graphql(
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  const ctx = createExecutionContext()
  const response = await worker.fetch(
    new Request('http://localhost/graphql', {
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...headers },
      method: 'POST',
    }),
    // No Mailchimp key: these tests must never reach Mailchimp.
    { ...productionEnv, MAILCHIMP_API_KEY: undefined },
    ctx,
  )
  await waitOnExecutionContext(ctx)
  return {
    json: (await response.json()) as {
      data?: Record<string, null | Record<string, unknown>>
      errors?: { extensions?: { code?: string }; message: string }[]
    },
    status: response.status,
  }
}

const subscribe = (email: string) => ({
  query: `mutation ($email: String!, $name: String!) {
    createSubscriber(email: $email, name: $name) { email name }
  }`,
  variables: { email, name: 'Bob' },
})

const countSubscribers = async (email: string) => {
  const row = await env.graphqlweekly
    .prepare('SELECT COUNT(*) AS n FROM Subscriber WHERE email = ?')
    .bind(email)
    .first<{ n: number }>()
  return row?.n ?? 0
}

describe('public form mutations (through the worker)', () => {
  it('subscribes normally without spam-protection extensions', async () => {
    const email = 'real-person@example.com'
    const { json } = await graphql(subscribe(email))
    expect(json.errors).toBeUndefined()
    expect(json.data?.createSubscriber).toEqual({ email, name: 'Bob' })
    expect(await countSubscribers(email)).toBe(1)
  })

  it('fakes success and stores nothing when the honeypot is filled', async () => {
    const email = 'bot@example.com'
    const { json } = await graphql({
      ...subscribe(email),
      extensions: { spamProtection: { honeypot: 'http://spam.example' } },
    })
    expect(json.errors).toBeUndefined()
    expect(json.data?.createSubscriber).toEqual({ email, name: 'Bob' })
    expect(await countSubscribers(email)).toBe(0)
  })

  it('fakes success for link submissions with a filled honeypot', async () => {
    const title = 'Spammy link'
    const { json } = await graphql({
      extensions: { spamProtection: { honeypot: 'yes' } },
      query: `mutation {
        createSubmissionLink(
          description: "d", email: "bot@example.com", name: "Bot",
          title: "${title}", url: "https://spam.example"
        ) { title }
      }`,
    })
    expect(json.errors).toBeUndefined()
    expect(json.data?.createSubmissionLink).toEqual({ title })
    const row = await env.graphqlweekly
      .prepare('SELECT COUNT(*) AS n FROM LinkSubmission WHERE title = ?')
      .bind(title)
      .first<{ n: number }>()
    expect(row?.n).toBe(0)
  })

  it('rate limits per client IP with the FORM_RATE_LIMITER binding', async () => {
    expect(env.FORM_RATE_LIMITER).toBeDefined()
    const headers = { 'CF-Connecting-IP': '198.51.100.42' }
    const statuses: number[] = []
    let lastCode: string | undefined
    for (let i = 0; i < 6; i++) {
      const { json, status } = await graphql(
        subscribe(`limited-${i}@example.com`),
        headers,
      )
      statuses.push(status)
      lastCode = json.errors?.[0]?.extensions?.code
    }
    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200])
    expect(statuses[5]).toBe(429)
    expect(lastCode).toBe('RATE_LIMITED')

    // A different IP is not affected.
    const other = await graphql(subscribe('other-ip@example.com'), {
      'CF-Connecting-IP': '198.51.100.43',
    })
    expect(other.status).toBe(200)
  })
})
