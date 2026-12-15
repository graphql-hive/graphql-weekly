/**
 * Pure helpers shared by the newsletter template and the Mailchimp campaign
 * code: subject line, preview text, issue URL and UTM tagging.
 */

export const SITE_URL = 'https://www.graphqlweekly.com'

const SUBJECT_TITLE_MAX = 80
const PREVIEW_TEXT_MAX = 140

interface TopicLike {
  links: { title: string }[]
}

function linkTitles(topics: TopicLike[]): string[] {
  return topics
    .flatMap((topic) => topic.links.map((link) => link.title.trim()))
    .filter(Boolean)
}

/** Truncates at a word boundary and appends an ellipsis when too long. */
export function truncate(text: string, max: number): string {
  const normalized = text.replaceAll(/\s+/g, ' ').trim()
  if (normalized.length <= max) return normalized
  const cut = normalized.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const base = lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut
  return `${base.replace(/[\s,.;:–—-]+$/, '')}…`
}

/** "GraphQL Weekly #N: <first link title>" */
export function getCampaignSubject(
  issueNumber: number,
  topics: TopicLike[],
): string {
  const [headline] = linkTitles(topics)
  const prefix = `GraphQL Weekly #${issueNumber}`
  return headline
    ? `${prefix}: ${truncate(headline, SUBJECT_TITLE_MAX)}`
    : prefix
}

/** The next few link titles after the headline, for the inbox preview line. */
export function getPreviewText(
  issueNumber: number,
  topics: TopicLike[],
): string {
  const rest = linkTitles(topics).slice(1, 4)
  if (rest.length === 0) {
    return `This week's GraphQL news, articles and tools – issue ${issueNumber}`
  }
  return truncate(`Also: ${rest.join(' · ')}`, PREVIEW_TEXT_MAX)
}

export function getIssueUrl(issueNumber: number): string {
  return `${SITE_URL}/issues/${issueNumber}/`
}

export interface UtmParams {
  utm_campaign: string
  utm_medium: string
  utm_source: string
}

export function utmForIssue(
  issueNumber: number,
  source = 'newsletter',
): UtmParams {
  return {
    utm_campaign: `issue-${issueNumber}`,
    utm_medium: 'email',
    utm_source: source,
  }
}

/**
 * Appends UTM params to an http(s) URL without re-serializing it, so existing
 * query strings and #fragments are preserved byte-for-byte. Non-http URLs
 * (mailto:, Mailchimp merge tags) and URLs that already carry UTM params are
 * returned unchanged.
 */
export function withUtm(url: string, params: UtmParams): string {
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) return url

  const hashIndex = trimmed.indexOf('#')
  const beforeHash = hashIndex === -1 ? trimmed : trimmed.slice(0, hashIndex)
  const hash = hashIndex === -1 ? '' : trimmed.slice(hashIndex)

  if (/[?&]utm_[a-z]+=/i.test(beforeHash)) return url

  const query = (Object.entries(params) as [string, string][])
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&')

  let separator = '&'
  if (!beforeHash.includes('?')) separator = '?'
  else if (beforeHash.endsWith('?') || beforeHash.endsWith('&')) separator = ''

  return `${beforeHash}${separator}${query}${hash}`
}

function isGraphQLWeeklyUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url)
    return (
      hostname === 'graphqlweekly.com' ||
      hostname.endsWith('.graphqlweekly.com')
    )
  } catch {
    return false
  }
}

/**
 * UTM tagging for links in an issue: our own site gets
 * utm_source=newsletter; outbound article links get utm_source=graphqlweekly
 * so the linked site can see where the traffic came from.
 */
export function tagIssueLink(url: string, issueNumber: number): string {
  return withUtm(
    url,
    utmForIssue(
      issueNumber,
      isGraphQLWeeklyUrl(url) ? 'newsletter' : 'graphqlweekly',
    ),
  )
}
