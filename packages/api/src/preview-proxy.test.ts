import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { afterEach, describe, expect, it, vi } from 'vitest'

import worker, { type Env } from './worker'

const env = { WORKERS_DEV_SUBDOMAIN: 'example' } as Env

async function fetchPreview(url: string, headers: Record<string, string> = {}) {
  const ctx = createExecutionContext()
  const response = await worker.fetch(new Request(url, { headers }), env, ctx)
  await waitOnExecutionContext(ctx)
  return response
}

describe('preview proxy', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['my-branch-cms', 'my-branch-api'])(
    'keeps %s out of search engines',
    async (subdomain) => {
      const upstream = vi.fn(
        async (_request: Request) =>
          new Response('<h1>Preview</h1>', {
            headers: { 'Content-Type': 'text/html' },
          }),
      )
      vi.stubGlobal('fetch', upstream)

      const response = await fetchPreview(
        `https://${subdomain}.graphqlweekly.com/issue/1?a=b`,
        { Origin: 'https://cms.graphqlweekly.com' },
      )

      expect(upstream).toHaveBeenCalledOnce()
      expect(upstream.mock.calls[0][0].url).toMatch(
        /^https:\/\/my-branch-graphqlweekly-(cms|api)\.example\.workers\.dev\/issue\/1\?a=b$/,
      )
      expect(response.status).toBe(200)
      expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
      expect(response.headers.get('Content-Type')).toBe('text/html')
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        'https://cms.graphqlweekly.com',
      )
      expect(await response.text()).toBe('<h1>Preview</h1>')
    },
  )
})
