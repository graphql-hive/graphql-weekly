import { render } from 'react-email'

import {
  getCampaignSubject,
  getPreviewText,
  Newsletter,
  type NewsletterTopic,
} from '../email'

export const MAILCHIMP_LIST_ID = 'b07e0b3012'

export interface MailchimpConfig {
  apiKey: string
  serverPrefix?: string
}

function mailchimpApi(config: MailchimpConfig) {
  const serverPrefix = config.serverPrefix || 'us13'
  return {
    authHeader: `Basic ${btoa(`anystring:${config.apiKey}`)}`,
    baseUrl: `https://${serverPrefix}.api.mailchimp.com/3.0`,
  }
}

export async function createEmailCampaign(
  config: MailchimpConfig,
  issueNumber: number,
  issueDate: string | undefined,
  topics: NewsletterTopic[],
  versionCount: number,
  isFoundationEdition: boolean,
): Promise<{ campaignId: string }> {
  const { authHeader, baseUrl } = mailchimpApi(config)
  const subjectLine = getCampaignSubject(issueNumber, topics)
  const previewText = getPreviewText(issueNumber, topics)

  // Create campaign
  const campaignResponse = await fetch(`${baseUrl}/campaigns`, {
    body: JSON.stringify({
      recipients: {
        list_id: MAILCHIMP_LIST_ID,
      },
      settings: {
        from_name: 'GraphQL Weekly',
        inline_css: true,
        preview_text: previewText,
        reply_to: 'hello@graphqlweekly.com',
        subject_line: subjectLine,
        title: `GraphQL Weekly - Issue ${issueNumber} (version ${versionCount})`,
      },
      type: 'regular',
    }),
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    method: 'POST',
  })

  if (!campaignResponse.ok) {
    const error = await campaignResponse.text()
    throw new Error(`Failed to create Mailchimp campaign: ${error}`)
  }

  const campaign = (await campaignResponse.json()) as { id: string }
  const campaignId = campaign.id

  // Render email HTML
  const emailHtml = await render(
    Newsletter({
      isFoundationEdition,
      issueDate,
      issueNumber,
      previewText,
      topics,
    }),
  )

  // Set campaign content
  const contentResponse = await fetch(
    `${baseUrl}/campaigns/${campaignId}/content`,
    {
      body: JSON.stringify({
        html: emailHtml,
      }),
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      method: 'PUT',
    },
  )

  if (!contentResponse.ok) {
    const error = await contentResponse.text()
    throw new Error(`Failed to set campaign content: ${error}`)
  }

  return { campaignId }
}

export interface MailchimpMember {
  email: string
  name: string
}

export type Md5Hex = (input: string) => Promise<string> | string

/**
 * MD5 via WebCrypto. Cloudflare Workers support MD5 in `crypto.subtle.digest`;
 * Bun does not, so scripts running under Bun pass their own hasher.
 */
async function md5HexWebCrypto(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'MD5',
    new TextEncoder().encode(input),
  )
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/** Mailchimp identifies list members by the MD5 hash of the lowercased email. */
export async function getSubscriberHash(
  email: string,
  md5Hex: Md5Hex = md5HexWebCrypto,
): Promise<string> {
  return md5Hex(email.trim().toLowerCase())
}

/**
 * Adds a member to the newsletter list, or updates their name if they are
 * already on it. New members get status "pending", so Mailchimp sends them a
 * confirmation email (double opt-in). Existing members keep their current
 * status, so this never resubscribes someone who unsubscribed.
 */
export async function upsertMailchimpMember(
  config: MailchimpConfig,
  member: MailchimpMember,
  md5Hex?: Md5Hex,
): Promise<void> {
  const { authHeader, baseUrl } = mailchimpApi(config)
  const email = member.email.trim()
  const hash = await getSubscriberHash(email, md5Hex)

  const response = await fetch(
    `${baseUrl}/lists/${MAILCHIMP_LIST_ID}/members/${hash}`,
    {
      body: JSON.stringify({
        email_address: email,
        merge_fields: { FNAME: member.name },
        status_if_new: 'pending',
      }),
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      method: 'PUT',
    },
  )

  if (!response.ok) {
    const error = await response.text()
    throw new Error(
      `Failed to upsert Mailchimp member (${response.status}): ${error}`,
    )
  }
}

export interface SubscriberSyncContext {
  env: {
    E2E_TEST?: string
    LOCAL_DEV?: string
    MAILCHIMP_API_KEY?: string
    MAILCHIMP_SERVER_PREFIX?: string
  }
  waitUntil: (promise: Promise<unknown>) => void
}

/**
 * Copies a new website subscriber to the Mailchimp list in the background.
 *
 * Never throws: the subscriber is already saved in D1, so a Mailchimp outage
 * or misconfiguration is logged instead of failing the sign-up. Without an
 * API key (local dev, e2e) nothing is sent to Mailchimp.
 */
export function syncSubscriberToMailchimp(
  ctx: SubscriberSyncContext,
  member: MailchimpMember,
): void {
  const { env } = ctx
  if (!env.MAILCHIMP_API_KEY) {
    if (env.LOCAL_DEV || env.E2E_TEST) {
      // eslint-disable-next-line no-console
      console.log(
        `[dev] Skipping Mailchimp sync for new subscriber ${member.email}`,
      )
    } else {
      // eslint-disable-next-line no-console
      console.error(
        'MAILCHIMP_API_KEY is not set; new subscriber was saved to D1 but not synced to Mailchimp',
      )
    }
    return
  }

  ctx.waitUntil(
    upsertMailchimpMember(
      {
        apiKey: env.MAILCHIMP_API_KEY,
        serverPrefix: env.MAILCHIMP_SERVER_PREFIX,
      },
      member,
    ).catch((error: unknown) => {
      // eslint-disable-next-line no-console
      console.error('Failed to sync subscriber to Mailchimp:', error)
    }),
  )
}
