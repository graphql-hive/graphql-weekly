import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import worker from '../worker'
import {
  getSubscriberHash,
  MAILCHIMP_LIST_ID,
  upsertMailchimpMember,
} from './mailchimp'

// Keep expected error logs out of the test output.
const silence = () => {
  /* noop */
}

const MAILCHIMP_API_PATTERN = /^https:\/\/[a-z0-9]+\.api\.mailchimp\.com\//

function mockFetch(response: () => Response) {
  const realFetch = globalThis.fetch
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      if (MAILCHIMP_API_PATTERN.test(url)) return response()
      return realFetch(input, init)
    })
}

function mailchimpCalls(fetchSpy: ReturnType<typeof mockFetch>) {
  return fetchSpy.mock.calls.filter(([input]) =>
    MAILCHIMP_API_PATTERN.test(
      input instanceof Request ? input.url : String(input),
    ),
  )
}

async function subscribe(
  email: string,
  envOverrides: Partial<typeof env> = {},
) {
  const ctx = createExecutionContext()
  const response = await worker.fetch(
    new Request('http://localhost/graphql', {
      body: JSON.stringify({
        query: `mutation ($email: String!, $name: String!) {
          createSubscriber(email: $email, name: $name) { email name }
        }`,
        variables: { email, name: 'Test User' },
      }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    }),
    { ...env, ...envOverrides },
    ctx,
  )
  await waitOnExecutionContext(ctx)
  const body = (await response.json()) as {
    data?: { createSubscriber: { email: string; name: string } | null }
    errors?: unknown[]
  }
  return { body, response }
}

async function subscriberRows(email: string) {
  const { results } = await env.graphqlweekly
    .prepare('SELECT email, name FROM Subscriber WHERE email = ?')
    .bind(email)
    .all()
  return results
}

describe('Mailchimp subscriber sync', () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(silence)
    vi.spyOn(console, 'log').mockImplementation(silence)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('hashes the lowercased email like Mailchimp does', async () => {
    // md5("test@example.com")
    expect(await getSubscriberHash('  Test@Example.COM ')).toBe(
      '55502f40dc8b7c769880b10874abc9d0',
    )
  })

  it('upserts the member as pending (double opt-in)', async () => {
    const fetchSpy = mockFetch(() => Response.json({ id: 'member' }))

    await upsertMailchimpMember(
      { apiKey: 'test-key-us21', serverPrefix: 'us21' },
      { email: 'Test@Example.com', name: 'Bob Loblaw' },
    )

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe(
      `https://us21.api.mailchimp.com/3.0/lists/${MAILCHIMP_LIST_ID}/members/55502f40dc8b7c769880b10874abc9d0`,
    )
    expect(init?.method).toBe('PUT')
    expect(new Headers(init?.headers).get('Authorization')).toBe(
      `Basic ${btoa('anystring:test-key-us21')}`,
    )
    expect(JSON.parse(init?.body as string)).toEqual({
      email_address: 'Test@Example.com',
      merge_fields: { FNAME: 'Bob Loblaw' },
      status_if_new: 'pending',
    })
  })

  it('throws with the Mailchimp error body on a non-2xx response', async () => {
    mockFetch(() => new Response('Invalid Resource', { status: 400 }))

    await expect(
      upsertMailchimpMember(
        { apiKey: 'test-key' },
        { email: 'a@example.com', name: 'A' },
      ),
    ).rejects.toThrow(/\(400\): Invalid Resource/)
  })

  it('createSubscriber saves to D1 and upserts the member in Mailchimp', async () => {
    const fetchSpy = mockFetch(() => Response.json({ id: 'member' }))
    const email = `sync-ok-${Date.now()}@example.com`

    const { body } = await subscribe(email, { MAILCHIMP_API_KEY: 'test-key' })

    expect(body.errors).toBeUndefined()
    expect(body.data?.createSubscriber).toEqual({ email, name: 'Test User' })
    expect(await subscriberRows(email)).toEqual([{ email, name: 'Test User' }])

    const calls = mailchimpCalls(fetchSpy)
    expect(calls).toHaveLength(1)
    const [url, init] = calls[0]
    expect(url).toBe(
      `https://us13.api.mailchimp.com/3.0/lists/${MAILCHIMP_LIST_ID}/members/${await getSubscriberHash(email)}`,
    )
    expect(init?.method).toBe('PUT')
    expect(JSON.parse(init?.body as string)).toMatchObject({
      email_address: email,
      status_if_new: 'pending',
    })
  })

  it('createSubscriber still succeeds and keeps the D1 row when Mailchimp fails', async () => {
    const fetchSpy = mockFetch(
      () => new Response('Service Unavailable', { status: 503 }),
    )
    const email = `sync-fail-${Date.now()}@example.com`

    const { body, response } = await subscribe(email, {
      MAILCHIMP_API_KEY: 'test-key',
    })

    expect(response.status).toBe(200)
    expect(body.errors).toBeUndefined()
    expect(body.data?.createSubscriber).toEqual({ email, name: 'Test User' })
    expect(await subscriberRows(email)).toEqual([{ email, name: 'Test User' }])
    expect(mailchimpCalls(fetchSpy)).toHaveLength(1)
    expect(consoleError).toHaveBeenCalledWith(
      'Failed to sync subscriber to Mailchimp:',
      expect.any(Error),
    )
  })

  it('createSubscriber still succeeds when the Mailchimp request throws', async () => {
    mockFetch(() => {
      throw new TypeError('network error')
    })
    const email = `sync-throw-${Date.now()}@example.com`

    const { body } = await subscribe(email, { MAILCHIMP_API_KEY: 'test-key' })

    expect(body.data?.createSubscriber).toEqual({ email, name: 'Test User' })
    expect(await subscriberRows(email)).toHaveLength(1)
    expect(consoleError).toHaveBeenCalledWith(
      'Failed to sync subscriber to Mailchimp:',
      expect.any(TypeError),
    )
  })

  it('does not call Mailchimp in local dev / e2e (no API key)', async () => {
    const fetchSpy = mockFetch(() => Response.json({}))
    const email = `sync-dev-${Date.now()}@example.com`

    const { body } = await subscribe(email, {
      E2E_TEST: 'true',
      MAILCHIMP_API_KEY: undefined,
    })

    expect(body.data?.createSubscriber).toEqual({ email, name: 'Test User' })
    expect(await subscriberRows(email)).toHaveLength(1)
    expect(mailchimpCalls(fetchSpy)).toHaveLength(0)
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('logs an error but keeps the subscriber when the API key is missing outside dev', async () => {
    const fetchSpy = mockFetch(() => Response.json({}))
    const email = `sync-nokey-${Date.now()}@example.com`

    const { body } = await subscribe(email, {
      E2E_TEST: undefined,
      LOCAL_DEV: undefined,
      MAILCHIMP_API_KEY: undefined,
    })

    expect(body.data?.createSubscriber).toEqual({ email, name: 'Test User' })
    expect(await subscriberRows(email)).toHaveLength(1)
    expect(mailchimpCalls(fetchSpy)).toHaveLength(0)
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('MAILCHIMP_API_KEY is not set'),
    )
  })
})
