import { render } from 'react-email'
import { describe, expect, it } from 'vitest'

import { truncate } from './campaign'
import {
  getCampaignSubject,
  getPreviewText,
  Newsletter,
  type NewsletterTopic,
  withUtm,
} from './index'
import { issue399 } from './templates/newsletter.fixture'

function hrefs(html: string): string[] {
  return [...html.matchAll(/href="([^"]*)"/g)].map((m) =>
    m[1].replaceAll('&amp;', '&'),
  )
}

describe('campaign subject and preview text', () => {
  it('uses the top headline in the subject', () => {
    expect(getCampaignSubject(399, issue399.topics)).toBe(
      'GraphQL Weekly #399: New GraphQL Codegen preview',
    )
  })

  it('truncates long headlines at a word boundary', () => {
    const topics: NewsletterTopic[] = [
      {
        links: [{ text: '', title: 'word '.repeat(40), url: 'https://a.b' }],
        title: 'Articles',
      },
    ]
    const subject = getCampaignSubject(1, topics)
    expect(subject.startsWith('GraphQL Weekly #1: word')).toBe(true)
    expect(subject.endsWith('word…')).toBe(true)
    expect(subject.length).toBeLessThanOrEqual(
      'GraphQL Weekly #1: '.length + 80,
    )
  })

  it('falls back to the issue number when there are no links', () => {
    expect(getCampaignSubject(5, [])).toBe('GraphQL Weekly #5')
    expect(getPreviewText(5, [])).toContain('issue 5')
  })

  it('previews the next link titles instead of repeating the subject', () => {
    const preview = getPreviewText(399, issue399.topics)
    expect(preview).toBe(
      'Also: Codegen migration codemod · Hive schema proposals preview · One API Definition To Rule Them All: Generating GraphQL Schemas From…',
    )
    expect(preview.length).toBeLessThanOrEqual(140)
    expect(preview).not.toContain('New GraphQL Codegen preview')
  })

  it('truncate leaves short strings alone', () => {
    expect(truncate('short', 10)).toBe('short')
  })
})

describe('withUtm', () => {
  const utm = {
    utm_campaign: 'issue-7',
    utm_medium: 'email',
    utm_source: 'newsletter',
  }
  const q = 'utm_campaign=issue-7&utm_medium=email&utm_source=newsletter'

  it('adds a query string', () => {
    expect(withUtm('https://x.dev/a', utm)).toBe(`https://x.dev/a?${q}`)
  })
  it('preserves existing query strings', () => {
    expect(withUtm('https://x.dev/a?b=1', utm)).toBe(`https://x.dev/a?b=1&${q}`)
  })
  it('keeps fragments at the end', () => {
    expect(withUtm('https://x.dev/a?b=1#sec', utm)).toBe(
      `https://x.dev/a?b=1&${q}#sec`,
    )
    expect(withUtm('https://x.dev/a#sec?x', utm)).toBe(
      `https://x.dev/a?${q}#sec?x`,
    )
  })
  it('leaves non-http links and already-tagged links alone', () => {
    expect(withUtm('mailto:a@b.c', utm)).toBe('mailto:a@b.c')
    expect(withUtm('*|UNSUB|*', utm)).toBe('*|UNSUB|*')
    expect(withUtm('https://x.dev/?utm_source=foo', utm)).toBe(
      'https://x.dev/?utm_source=foo',
    )
  })
})

describe('Newsletter template', () => {
  it('renders the regular edition', async () => {
    const html = await render(Newsletter(issue399))
    const links = hrefs(html)

    // Preview text comes from the following link titles
    expect(html).toContain('Also: Codegen migration codemod')
    expect(html).not.toContain('GraphQL Weekly - Issue 399')

    // Read on the web
    expect(html).toContain('Read on the web')
    expect(links).toContain(
      'https://www.graphqlweekly.com/issues/399/?utm_campaign=issue-399&utm_medium=email&utm_source=newsletter',
    )

    // Every graphqlweekly.com link is tagged
    const ownLinks = links.filter((l) => l.includes('graphqlweekly.com'))
    expect(ownLinks.length).toBeGreaterThan(0)
    for (const link of ownLinks) {
      expect(link).toContain('utm_source=newsletter')
      expect(link).toContain('utm_medium=email')
      expect(link).toContain('utm_campaign=issue-399')
    }

    // Outbound article links are tagged too
    const article = issue399.topics[0].links[0].url
    expect(links).toContain(
      `${article}?utm_campaign=issue-399&utm_medium=email&utm_source=graphqlweekly`,
    )

    // Community link is Discord, not Prisma's Slack
    expect(links).toContain('https://discord.graphql.org/')
    expect(html).toContain('Join us on Discord')

    // No stale sponsor / Prisma / dead Foundation links
    expect(html).not.toMatch(/imgur\.com/)
    expect(html).not.toMatch(/stellate/i)
    expect(html).not.toMatch(/prisma/i)
    expect(html).not.toContain('slack.prisma.io')
    expect(html).not.toContain('foundation.graphql.org')
  })

  it('renders the Foundation edition without Prisma copy', async () => {
    const html = await render(
      Newsletter({ ...issue399, isFoundationEdition: true }),
    )
    expect(html).toContain('Foundation Edition')
    expect(html).toContain('https://the-guild.dev/')
    expect(html).toContain('https://graphql.org/community/foundation/')
    expect(html).not.toMatch(/prisma/i)
    expect(html).not.toContain('foundation.graphql.org')
  })

  it('renders the sponsor slot only when a sponsor is given', async () => {
    const html = await render(
      Newsletter({
        ...issue399,
        sponsor: {
          alt: 'Acme',
          href: 'https://acme.example/',
          imageUrl: 'https://acme.example/banner.png',
        },
      }),
    )
    expect(html).toContain('https://acme.example/banner.png')
    expect(html).toContain('alt="Acme"')
  })
})
