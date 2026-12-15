import { Fragment } from 'react'
import {
  Body,
  Column,
  Container,
  Font,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from 'react-email'

import {
  getIssueUrl,
  getPreviewText,
  SITE_URL,
  tagIssueLink,
  utmForIssue,
  withUtm,
} from '../campaign'
import { issue399 } from './newsletter.fixture'

export const colorMap: Record<string, string> = {
  announcements: '#fe6319',
  articles: '#f531b1',
  events: '#009BE3',
  community: '#009BE3',
  'community & events': '#009BE3',
  conference: '#6560E2',
  default: '#f531b1',
  'open source': '#F0950C',
  'podcasts and shows': '#27AE60',
  'tools & open source': '#F0950C',
  tutorials: '#6560E2',
  'twitter threads': '#2A9EF2',
  videos: '#27AE60',
}

function getColor(title: string): string {
  return colorMap[title.toLowerCase()] || colorMap.default
}

export interface NewsletterLink {
  text: string
  title: string
  url: string
}

export interface NewsletterTopic {
  links: NewsletterLink[]
  title: string
}

/**
 * Optional sponsor slot. Off by default: nothing is rendered unless a sponsor
 * is passed in explicitly.
 */
export interface NewsletterSponsor {
  alt: string
  height?: number
  href: string
  imageUrl: string
  width?: number
}

export interface NewsletterProps {
  isFoundationEdition?: boolean
  issueDate?: string
  issueNumber: number
  /** @deprecated Use issueNumber instead */
  issueTitle?: string
  /** Inbox preview line. Defaults to the next few link titles. */
  previewText?: string
  sponsor?: NewsletterSponsor
  topics: NewsletterTopic[]
}

function TopicSection({
  issueNumber,
  topic,
}: {
  issueNumber: number
  topic: NewsletterTopic
}) {
  const color = getColor(topic.title)

  return (
    <Section style={{ marginBottom: '16px' }}>
      <Row>
        <Column
          style={{ backgroundColor: color, borderRadius: '8px 0 0 8px' }}
          width={8}
        />
        <Column
          className="article-box-content"
          style={{
            ...styles.articleBoxContent,
            backgroundColor: '#f6f6f7',
            borderRadius: '0 8px 8px 0',
          }}
        >
          <Text className="topic" style={{ ...styles.articleTitle, color }}>
            {topic.title}
          </Text>
          {topic.links.map((link, index) => (
            <Fragment key={index}>
              {index > 0 && <hr style={styles.hr} />}
              <Link
                href={tagIssueLink(link.url, issueNumber)}
                style={{ ...styles.linkTitle, display: 'block' }}
              >
                {link.title}
              </Link>
              <Text style={styles.linkText}>{link.text}</Text>
            </Fragment>
          ))}
        </Column>
      </Row>
    </Section>
  )
}

function FoundationHeader() {
  return (
    <Section style={{ marginBottom: '10px' }}>
      <Text style={{ ...styles.articleTitle, color: '#f531b1' }}>
        Welcome to GraphQL Weekly: Foundation Edition!
      </Text>
      <Text style={styles.bodyText}>
        GraphQL Weekly is curated by{' '}
        <Link href="https://the-guild.dev/" style={styles.link}>
          The Guild
        </Link>{' '}
        and the GraphQL community. This edition also brings you the latest news
        from the{' '}
        <Link
          href="https://graphql.org/community/foundation/"
          style={styles.link}
        >
          GraphQL Foundation
        </Link>
        .
      </Text>
      <Section style={styles.foundationBox}>
        <Text style={styles.foundationText}>
          <em>
            The{' '}
            <Link
              href="https://graphql.org/community/foundation/"
              style={styles.link}
            >
              GraphQL Foundation
            </Link>{' '}
            provides governance for GraphQL as well as vendor-neutral oversight
            of funding, events, operations resources, and more. It was formed by{' '}
            <Link
              href="https://landscape.graphql.org/category=graph-ql-foundation-member&format=logo-mode"
              style={styles.link}
            >
              various tech companies
            </Link>{' '}
            and hosted under the{' '}
            <Link href="https://www.linuxfoundation.org/" style={styles.link}>
              Linux Foundation
            </Link>
            . It's an open, neutral home for the GraphQL community.
          </em>
        </Text>
        <Text style={styles.foundationText}>
          <em>
            You can find out more by visiting{' '}
            <Link
              href="https://graphql.org/community/foundation/"
              style={styles.link}
            >
              graphql.org/community/foundation
            </Link>
          </em>
        </Text>
      </Section>
    </Section>
  )
}

function FoundationFooter() {
  return (
    <Section style={{ padding: '10px 30px' }}>
      <Text style={styles.footerTitle}>Get Involved!</Text>
      <Text style={styles.bodyText}>
        Developers can get involved in the community and contribute to the
        project at{' '}
        <Link href="https://github.com/graphql" style={styles.link}>
          https://github.com/graphql
        </Link>
        .
      </Text>
      <Text style={styles.bodyText}>
        Organizations interested in becoming members of the GraphQL Foundation
        or the GraphQL Specification can learn more on the{' '}
        <Link
          href="https://graphql.org/community/foundation/join/"
          style={styles.link}
        >
          Foundation&apos;s membership page
        </Link>
        . If you have questions about membership, please send an email to{' '}
        <Link href="mailto:membership@graphql.org" style={styles.link}>
          membership@graphql.org
        </Link>
        .
      </Text>
    </Section>
  )
}

export function Newsletter({
  isFoundationEdition = false,
  issueDate,
  issueNumber,
  previewText,
  sponsor,
  topics = [],
}: NewsletterProps) {
  const siteUtm = utmForIssue(issueNumber)
  const issueUrl = withUtm(getIssueUrl(issueNumber), siteUtm)
  const homeUrl = withUtm(`${SITE_URL}/`, siteUtm)
  const firstTopic = topics[0]
  const restTopics = topics.slice(1)
  const firstTopicColor = firstTopic
    ? getColor(firstTopic.title)
    : colorMap.default

  return (
    <Html>
      <Head>
        {[400, 500, 600].map((weight) => (
          <Font
            fallbackFontFamily={['Helvetica', 'Arial', 'sans-serif']}
            fontFamily="Rubik"
            fontStyle="normal"
            fontWeight={weight}
            key={weight}
            webFont={{
              format: 'woff2',
              url: 'https://fonts.gstatic.com/s/rubik/v31/iJWKBXyIfDnIV7nBrXw.woff2',
            }}
          />
        ))}
        <style>{`
          @media only screen and (max-width: 600px) {
            .article-box-content {
              padding: 32px 32px 32px 24px !important;
            }
            .topic {
              font-size: 16px !important;
              line-height: 1.5 !important;
              margin-bottom: 16px !important;
            }
            hr {
              margin: 24px 0 !important;
            }
          }
        `}</style>
      </Head>
      <Preview>{previewText ?? getPreviewText(issueNumber, topics)}</Preview>
      <Body style={styles.body}>
        {/* 3-column table with rowspan for Gmail-compatible overlap */}
        <table
          border={0}
          cellPadding={0}
          cellSpacing={0}
          style={{ borderCollapse: 'collapse' }}
          width="100%"
        >
          <tbody>
            {/* Row 1: Pink header height - side cells set the pink bg width */}
            <tr style={{ height: '284px' }}>
              <td style={{ backgroundColor: '#D60690', minWidth: '10px' }}>
                &nbsp;
              </td>
              <td
                rowSpan={2}
                style={{
                  backgroundColor: '#D60690',
                  borderRadius: '0 0 9px 9px',
                  maxWidth: '680px',
                  width: '680px',
                }}
                valign="top"
              >
                {/* Header content */}
                <table
                  border={0}
                  cellPadding={0}
                  cellSpacing={0}
                  style={{ width: '100%' }}
                >
                  <tbody>
                    <tr>
                      <td style={{ padding: '40px 0 25px' }}>
                        <table border={0} cellPadding={0} cellSpacing={0}>
                          <tbody>
                            <tr>
                              <td style={{ verticalAlign: 'top' }}>
                                <Img
                                  alt="GraphQL Weekly"
                                  height={55}
                                  src="https://graphqlweekly.com/assets/WeeklyLogo.png"
                                  width={55}
                                />
                              </td>
                              <td style={{ paddingLeft: '6px' }}>
                                <Text style={styles.logoTitle}>GraphQL</Text>
                                <Text style={styles.logoSubtitle}>Weekly</Text>
                              </td>
                              <td style={{ width: '100%' }}>&nbsp;</td>
                              <td style={{ verticalAlign: 'middle' }}>
                                <Link href={issueUrl} style={styles.viewLink}>
                                  Read on the web
                                  <Img
                                    alt=""
                                    height={12}
                                    src="https://graphqlweekly.com/assets/Arrow.png"
                                    style={{
                                      display: 'inline-block',
                                      marginBottom: '2px',
                                      marginLeft: '10px',
                                      verticalAlign: 'middle',
                                    }}
                                    width={12}
                                  />
                                </Link>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                    {/*
                      Badge row - simulates overlap without negative margins

                      Gmail and many email clients don't support negative margins,
                      so we can't use `margin-top: -16px` to make the badge overlap
                      the pink header and white content box.

                      Instead, we create a row with 3 cells that have split backgrounds:

                      ┌────────┬─────────────────────────────────────────┬────────┐
                      │ pink   │    ┌─────────────────────────────┐      │ pink   │
                      │────────│    │     ISSUE 399 • JAN 18      │      │────────│
                      │ topic  │    └─────────────────────────────┘      │ white  │
                      │ color  │        pink to white background         │ corner │
                      └────────┴─────────────────────────────────────────┴────────┘

                      - Left cell (8px): pink top, topic color bottom with top-left radius
                      - Center cell: 1x2px PNG (pink/white) stretched as background, badge centered
                      - Right cell (8px): pink top, white bottom with top-right radius
                    */}
                    <tr>
                      <td>
                        <table
                          border={0}
                          cellPadding={0}
                          cellSpacing={0}
                          style={{ width: '100%' }}
                        >
                          <tbody>
                            <tr>
                              {/* Left cell: pink top, topic color bottom (the colored border) */}
                              <td style={{ verticalAlign: 'top' }} width={8}>
                                <div
                                  style={{
                                    backgroundColor: '#D60690',
                                    height: '16px',
                                  }}
                                />
                                <div
                                  style={{
                                    backgroundColor: firstTopicColor,
                                    borderRadius: '8px 0 0 0',
                                    height: '16px',
                                  }}
                                />
                              </td>
                              {/* Center cell: pink/white background image, badge centered */}
                              <td
                                align="center"
                                style={{
                                  backgroundImage:
                                    'url(https://graphqlweekly.com/assets/badge-bg.png)',
                                  backgroundSize: '100% 100%',
                                  height: '32px',
                                  verticalAlign: 'middle',
                                }}
                              >
                                <Text style={styles.issueTag}>
                                  Issue {issueNumber}
                                  {issueDate && (
                                    <span
                                      style={{
                                        marginLeft: '4px',
                                        opacity: 0.66,
                                      }}
                                    >
                                      • {issueDate}
                                    </span>
                                  )}
                                </Text>
                              </td>
                              {/* Right cell: pink top, white bottom with rounded corner */}
                              <td style={{ verticalAlign: 'top' }} width={8}>
                                <div
                                  style={{
                                    backgroundColor: '#D60690',
                                    height: '16px',
                                  }}
                                />
                                <div
                                  style={{
                                    backgroundColor: '#f6f6f7',
                                    borderRadius: '0 8px 0 0',
                                    height: '16px',
                                  }}
                                />
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                    {/* First Topic Box content (no badge, no negative margin) */}
                    {firstTopic && (
                      <tr>
                        <td>
                          <table
                            border={0}
                            cellPadding={0}
                            cellSpacing={0}
                            style={{
                              backgroundColor: '#f6f6f7',
                              borderRadius: '0 0 8px 8px',
                              boxShadow: '0px 4px 16px rgba(8, 17, 70, 0.05)',
                              width: '100%',
                            }}
                          >
                            <tbody>
                              <tr>
                                <td
                                  style={{
                                    backgroundColor: firstTopicColor,
                                    borderRadius: '0 0 0 8px',
                                  }}
                                  width={8}
                                />
                                <td
                                  className="article-box-content"
                                  style={styles.articleBoxContent}
                                  valign="top"
                                >
                                  {isFoundationEdition && <FoundationHeader />}

                                  <Text
                                    className="topic"
                                    style={{
                                      ...styles.articleTitle,
                                      color: firstTopicColor,
                                    }}
                                  >
                                    {firstTopic.title}
                                  </Text>
                                  {firstTopic.links.map((link, index) => (
                                    <Fragment key={index}>
                                      {index > 0 && <hr style={styles.hr} />}
                                      <Link
                                        href={tagIssueLink(
                                          link.url,
                                          issueNumber,
                                        )}
                                        style={{
                                          ...styles.linkTitle,
                                          display: 'block',
                                        }}
                                      >
                                        {link.title}
                                      </Link>
                                      <Text style={styles.linkText}>
                                        {link.text}
                                      </Text>
                                    </Fragment>
                                  ))}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </td>
              <td style={{ backgroundColor: '#D60690', minWidth: '10px' }}>
                &nbsp;
              </td>
            </tr>
            {/* Row 2: Below pink header - middle cell spanned from row 1 */}
            <tr>
              <td style={{ minWidth: '10px' }}>&nbsp;</td>
              <td style={{ minWidth: '10px' }}>&nbsp;</td>
            </tr>
          </tbody>
        </table>

        <Container
          style={{
            margin: '0 auto',
            maxWidth: '700px',
            padding: '0 10px',
          }}
        >
          {/* Rest of Topics */}
          <Section style={{ paddingTop: '16px' }}>
            {restTopics.map((topic, index) => (
              <TopicSection
                issueNumber={issueNumber}
                key={index}
                topic={topic}
              />
            ))}
          </Section>

          {/* Optional sponsor slot (off unless a sponsor is passed in) */}
          {sponsor && (
            <Section style={styles.bannerBox}>
              <Link href={sponsor.href}>
                <Img
                  alt={sponsor.alt}
                  height={sponsor.height ?? 340}
                  src={sponsor.imageUrl}
                  style={{ height: 'auto', maxWidth: '100%' }}
                  width={sponsor.width ?? 680}
                />
              </Link>
            </Section>
          )}

          {isFoundationEdition && <FoundationFooter />}

          {/* Footer Links */}
          <Section style={{ marginTop: '64px', textAlign: 'center' }}>
            <Link href={homeUrl} style={styles.footerLink}>
              View all issues
            </Link>
            <Link
              href="https://twitter.com/graphqlweekly"
              style={styles.footerLink}
            >
              Follow on Twitter
            </Link>
            <Link href="https://discord.graphql.org/" style={styles.footerLink}>
              Join us on Discord
            </Link>
          </Section>

          {/* Footer Text */}
          <Section style={{ padding: '42px 0 64px', textAlign: 'center' }}>
            <Text style={styles.footerText}>
              If you were forwarded this newsletter and you like it, you can{' '}
              <Link href={homeUrl} style={styles.footerTextLink}>
                subscribe here
              </Link>
              .
            </Text>
            <Text style={styles.footerText}>
              If you don't want these updates anymore, you can{' '}
              {/* Mailchimp merge tag */}
              <Link href="*|UNSUB|*" style={styles.footerTextLink}>
                unsubscribe here
              </Link>
              .
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

const styles = {
  articleBox: {
    backgroundColor: '#f6f6f7',
    boxShadow: '0px 4px 16px rgba(8, 17, 70, 0.05)',
  },
  articleBoxContent: {
    padding: '48px 48px 48px 40px',
  },
  articleTitle: {
    fontSize: '18px',
    fontWeight: 500,
    lineHeight: '18px',
    margin: '0 0 32px 0',
    textTransform: 'uppercase' as const,
  },
  bannerBox: {
    backgroundColor: '#f6f6f7',
    borderRadius: '8px',
    boxShadow: '0px 4px 16px rgba(8, 17, 70, 0.05)',
    marginTop: '16px',
    overflow: 'hidden',
  },
  body: {
    backgroundColor: '#E5E5E5',
    fontFamily:
      '"Rubik", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    margin: 0,
    padding: 0,
    WebkitFontSmoothing: 'antialiased',
  },
  bodyText: {
    color: '#081146',
    fontSize: '16px',
    fontWeight: 400,
    lineHeight: '1.75',
    margin: '0 0 16px 0',
  },
  footerLink: {
    color: '#081146',
    display: 'inline-block',
    fontSize: '18px',
    fontWeight: 500,
    margin: '0 16px 12px',
    textDecoration: 'none',
  },
  footerText: {
    color: '#698391',
    fontSize: '14px',
    lineHeight: '20px',
    margin: '0 0 8px 0',
  },
  footerTextLink: {
    color: '#698391',
    textDecoration: 'underline',
  },
  footerTitle: {
    fontSize: '20px',
    fontWeight: 500,
    margin: '0 0 16px 0',
  },
  foundationBox: {
    backgroundColor: '#eaeaea',
    borderRadius: '10px',
    margin: '10px 0 30px',
    padding: '10px 20px',
  },
  foundationText: {
    color: '#081146',
    fontSize: '14px',
    lineHeight: '1.6',
    margin: '8px 0',
  },
  hr: {
    border: 'none',
    borderTop: '1px solid rgb(197, 200, 220, 0.75)',
    margin: '40px 0',
  },
  issueTag: {
    backgroundColor: '#6560e2',
    borderRadius: '32px',
    boxShadow: '0px 4px 10px rgba(23, 43, 58, 0.25)',
    boxSizing: 'border-box' as const,
    color: '#ffffff',
    display: 'inline-block',
    fontSize: '16px',
    fontWeight: 500,
    height: '32px',
    lineHeight: '32px',
    margin: 0,
    padding: '0 17px',
    textTransform: 'uppercase' as const,
  },
  link: {
    color: '#D60690',
    textDecoration: 'underline',
  },
  linkText: {
    color: '#081146',
    fontSize: '16px',
    fontWeight: 400,
    lineHeight: '1.75',
    margin: '24px 0 0 0',
  },
  linkTitle: {
    color: '#081146',
    fontSize: '24px',
    fontWeight: 500,
    lineHeight: '1.33',
    margin: 0,
    textDecoration: 'none',
  },
  logoSubtitle: {
    color: '#ffffff',
    fontSize: '25px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    lineHeight: '25px',
    margin: 0,
  },
  logoTitle: {
    color: '#ffffff',
    fontSize: '16px',
    fontWeight: 500,
    lineHeight: '15px',
    margin: 0,
  },
  viewLink: {
    color: '#ffffff',
    fontSize: '18px',
    fontWeight: 500,
    margin: 0,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  },
} as const

export default Newsletter

Newsletter.PreviewProps = issue399 satisfies NewsletterProps
