import { env, exports } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'

// Draft (unpublished) issues must only be visible to collaborators.

const PUBLISHED = { id: 'pub-issue', number: 101, title: 'Issue 101' }
const DRAFT = { id: 'draft-issue', number: 102, title: 'Issue 102' }
const AUTHOR_ID = 'drafts-test-author'

async function seed() {
  const db = env.graphqlweekly
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO Author (id, avatarUrl, name, description) VALUES (?, '', 'Author', '')`,
      )
      .bind(AUTHOR_ID),
    db
      .prepare(
        `INSERT OR IGNORE INTO Issue (id, title, number, published, date, authorId) VALUES (?, ?, ?, 1, '2026-01-01T00:00:00.000Z', ?)`,
      )
      .bind(PUBLISHED.id, PUBLISHED.title, PUBLISHED.number, AUTHOR_ID),
    db
      .prepare(
        `INSERT OR IGNORE INTO Issue (id, title, number, published, date, authorId) VALUES (?, ?, ?, 0, '2026-02-01T00:00:00.000Z', ?)`,
      )
      .bind(DRAFT.id, DRAFT.title, DRAFT.number, AUTHOR_ID),
    db
      .prepare(
        `INSERT OR IGNORE INTO Topic (id, title, issue_comment, position, issueId) VALUES ('pub-topic', 'Published Topic', '', 0, ?)`,
      )
      .bind(PUBLISHED.id),
    db
      .prepare(
        `INSERT OR IGNORE INTO Topic (id, title, issue_comment, position, issueId) VALUES ('draft-topic', 'Draft Topic', '', 0, ?)`,
      )
      .bind(DRAFT.id),
    db.prepare(
      `INSERT OR IGNORE INTO Topic (id, title, issue_comment, position, issueId) VALUES ('orphan-topic', 'Orphan Topic', '', 0, NULL)`,
    ),
    db.prepare(
      `INSERT OR IGNORE INTO Link (id, position, title, url, topicId) VALUES ('pub-link', 0, 'Published Link', 'https://example.com/pub', 'pub-topic')`,
    ),
    db.prepare(
      `INSERT OR IGNORE INTO Link (id, position, title, url, topicId) VALUES ('draft-link', 0, 'Draft Link', 'https://example.com/draft', 'draft-topic')`,
    ),
  ])
}

/** Signs up a user and returns its session cookie (`name=value`). */
async function signUp(
  email: string,
  { collaborator }: { collaborator: boolean },
): Promise<string> {
  const res = await exports.default.fetch(
    'http://localhost/auth/sign-up/email',
    {
      body: JSON.stringify({
        email,
        handle: email.split('@')[0],
        name: email,
        password: 'vitest-password-123',
      }),
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:2016',
      },
      method: 'POST',
    },
  )
  expect(res.status).toBe(200)
  // Only keep the session token cookie, not the session_data cookie cache,
  // so the session (and its isCollaborator flag) is read from the DB.
  const tokenCookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .find((c) => c.startsWith('better-auth.session_token='))
  expect(tokenCookie).toBeDefined()

  if (collaborator) {
    // Mirrors what the session-create hook stores for allow-listed users.
    await env.graphqlweekly
      .prepare(
        `UPDATE session SET isCollaborator = 1 WHERE userId = (SELECT id FROM user WHERE email = ?)`,
      )
      .bind(email)
      .run()
  }
  return tokenCookie as string
}

async function gql<T>(
  query: string,
  cookie?: string,
): Promise<{ data: T; response: Response }> {
  const response = await exports.default.fetch('http://localhost/graphql', {
    body: JSON.stringify({ query }),
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    method: 'POST',
  })
  const body = await response.json<{ data: T; errors?: unknown[] }>()
  expect(body.errors).toBeUndefined()
  return { data: body.data, response }
}

const ALL_ISSUES = `{ allIssues { number published topics { title links { title } } } }`
const ALL_TOPICS = `{ allTopics { title issue { number } links { title } } }`
const TOP_TOPICS = `{ allTopics(orderBy: ISSUE_COUNT) { title } }`
const AUTHOR_ISSUES = `{ allAuthors { id issues { number } } }`
const issueBy = (by: string) => `{ issue(by: { ${by} }) { number } }`

type AllIssues = {
  allIssues: {
    number: number
    published: boolean
    topics: { links: { title: string }[]; title: string }[]
  }[]
}
type AllTopics = {
  allTopics: {
    issue: { number: number } | null
    links: { title: string }[]
    title: string
  }[]
}
type Authors = {
  allAuthors: { id: string; issues: { number: number }[] }[]
}

const cookies: Partial<Record<'collaborator' | 'non-collaborator', string>> = {}

function cookieFor(viewer: 'anonymous' | 'non-collaborator') {
  return viewer === 'anonymous' ? undefined : cookies[viewer]
}

describe('draft issue visibility', () => {
  let collaboratorCookie: string
  let nonCollaboratorCookie: string

  beforeAll(async () => {
    await seed()
    collaboratorCookie = await signUp('collab@vitest.local', {
      collaborator: true,
    })
    nonCollaboratorCookie = await signUp('visitor@vitest.local', {
      collaborator: false,
    })
    cookies.collaborator = collaboratorCookie
    cookies['non-collaborator'] = nonCollaboratorCookie
  })

  for (const viewer of ['anonymous', 'non-collaborator'] as const) {
    describe(viewer, () => {
      it('allIssues returns only published issues', async () => {
        const { data } = await gql<AllIssues>(ALL_ISSUES, cookieFor(viewer))
        const numbers = data.allIssues.map((i) => i.number)
        expect(numbers).toContain(PUBLISHED.number)
        expect(numbers).not.toContain(DRAFT.number)
        expect(data.allIssues.every((i) => i.published)).toBe(true)
        expect(JSON.stringify(data)).not.toMatch(/Draft/)
      })

      it('issue(by) returns null for a draft', async () => {
        for (const by of [`id: "${DRAFT.id}"`, `number: ${DRAFT.number}`]) {
          const { data } = await gql<{ issue: null }>(
            issueBy(by),
            cookieFor(viewer),
          )
          expect(data.issue).toBeNull()
        }
        const { data } = await gql<{ issue: { number: number } }>(
          issueBy(`number: ${PUBLISHED.number}`),
          cookieFor(viewer),
        )
        expect(data.issue?.number).toBe(PUBLISHED.number)
      })

      it('allTopics hides topics and links of drafts', async () => {
        const { data } = await gql<AllTopics>(ALL_TOPICS, cookieFor(viewer))
        const titles = data.allTopics.map((t) => t.title)
        expect(titles).toContain('Published Topic')
        expect(titles).not.toContain('Draft Topic')
        expect(titles).not.toContain('Orphan Topic')
        expect(JSON.stringify(data)).not.toMatch(/Draft/)

        const top = await gql<{ allTopics: { title: string }[] }>(
          TOP_TOPICS,
          cookieFor(viewer),
        )
        expect(top.data.allTopics.map((t) => t.title)).not.toContain(
          'Draft Topic',
        )
      })

      it('Author.issues hides drafts', async () => {
        const { data } = await gql<Authors>(AUTHOR_ISSUES, cookieFor(viewer))
        const author = data.allAuthors.find((a) => a.id === AUTHOR_ID)
        expect(author?.issues.map((i) => i.number)).toEqual([PUBLISHED.number])
      })
    })
  }

  describe('collaborator', () => {
    it('sees drafts everywhere', async () => {
      const issues = await gql<AllIssues>(ALL_ISSUES, collaboratorCookie)
      const draft = issues.data.allIssues.find((i) => i.number === DRAFT.number)
      expect(draft?.published).toBe(false)
      expect(draft?.topics[0]?.links[0]?.title).toBe('Draft Link')

      for (const by of [`id: "${DRAFT.id}"`, `number: ${DRAFT.number}`]) {
        const { data } = await gql<{ issue: { number: number } }>(
          issueBy(by),
          collaboratorCookie,
        )
        expect(data.issue?.number).toBe(DRAFT.number)
      }

      const topics = await gql<AllTopics>(ALL_TOPICS, collaboratorCookie)
      const draftTopic = topics.data.allTopics.find(
        (t) => t.title === 'Draft Topic',
      )
      expect(draftTopic?.issue?.number).toBe(DRAFT.number)
      expect(topics.data.allTopics.map((t) => t.title)).toContain(
        'Orphan Topic',
      )

      const top = await gql<{ allTopics: { title: string }[] }>(
        TOP_TOPICS,
        collaboratorCookie,
      )
      expect(top.data.allTopics.map((t) => t.title)).toContain('Draft Topic')

      const authors = await gql<Authors>(AUTHOR_ISSUES, collaboratorCookie)
      const author = authors.data.allAuthors.find((a) => a.id === AUTHOR_ID)
      expect(author?.issues.map((i) => i.number).sort()).toEqual([
        PUBLISHED.number,
        DRAFT.number,
      ])
    })
  })

  describe('caching', () => {
    it('marks signed-in responses as private', async () => {
      for (const cookie of [collaboratorCookie, nonCollaboratorCookie]) {
        const { response } = await gql(ALL_ISSUES, cookie)
        expect(response.headers.get('Cache-Control')).toBe('private, no-store')
      }
    })

    it('leaves anonymous responses cacheable', async () => {
      const { response } = await gql(ALL_ISSUES)
      expect(response.headers.get('Cache-Control')).toBeNull()
    })
  })
})
