# GraphQL Weekly

Archive website for the GraphQL Weekly newsletter at [graphqlweekly.com](https://www.graphqlweekly.com).

## Workflow

1. Collect links throughout the week
2. Create new issue, add topics (Articles & Videos, Open Source, etc.)
3. Assign 5-6 links per issue, write descriptions
4. Publish to preview, gather feedback
5. Send newsletter via Mailchimp

## Stack

- **Astro** — static site generator
- **React** — interactive components (sidebar, playground)
- **Tailwind CSS** — styling
- **Bun** — package manager and runtime
- **Turbo** — monorepo task orchestration and caching
- **Cloudflare Workers + D1** — API and database

## Monorepo Structure

```
packages/
├── web/         # Astro static site (graphqlweekly.com)
├── api/         # Cloudflare Worker + D1 (GraphQL API)
├── cms/         # Astro + React curator app
└── e2e/         # Playwright end-to-end tests
```

## Domains

| Service | Local                 | Production                    |
| ------- | --------------------- | ----------------------------- |
| API     | http://localhost:2012 | https://api.graphqlweekly.com |
| Website | http://localhost:2015 | https://graphqlweekly.com     |
| CMS     | http://localhost:2016 | https://cms.graphqlweekly.com |

### API Endpoints

- `/graphql` - GraphQL API
- `/auth/*` - Better Auth (GitHub OAuth)
- `/health` - Health check

## Development

**Prerequisites:** Bun 1.4.5, Node >=24.1.0

### Setup

```bash
bun install
cd packages/api && cp .dev.vars.e2e .dev.vars  # then fill in real secrets
bun run migrate:up                              # apply D1 migrations locally
```

### Commands

All commands run through Turbo from the root.

```bash
bun dev              # start all dev servers concurrently
bun run build        # production build
bun run test         # unit (Vitest) + e2e (Playwright)
bun run codegen      # regenerate GraphQL types (run after schema changes)
bun run lint         # ESLint
bun run format       # Prettier
bun run typecheck    # TypeScript across all packages
bun run deploy       # build + deploy to Cloudflare
```

E2E tests seed a local D1 database and start all services automatically. For interactive debugging:

```bash
cd packages/e2e
bun run test:ui      # Playwright UI mode
```

## Architecture

### Two GraphQL Backends

```
┌─────────────────────────────────────────────────────────────┐
│                    graphqlweekly.com                        │
└─────────────────────────────────────────────────────────────┘
          │                               │
          │ read                          │ write
          ▼                               ▼
┌────────────────────────────────┐    ┌──────────────────────────────┐
│  graphql-weekly.graphqcdn.app |    │  graphqlweekly.com/graphql  │
│                               │    │                             │
│  (Stellate)                   │    |  (GraphQL Yoga, Workers)    │
│  Issues, Topics, Links        │    │  Subscriptions, Submissions │
└────────────────────────────────┘    └──────────────────────────────┘
```

### Read API — `https://graphql-weekly.graphcdn.app`

Stellate (formerly GraphCDN) edge-cached GraphQL endpoint serving all newsletter content.

**Build time:** `src/lib/api.ts` fetches all issues via `getAllIssues()` to generate static pages for every issue and topic.

**Runtime:** The interactive Playground in the footer (`src/components/home/Footer/Playground.tsx`) lets users run GraphQL queries against this endpoint.

### Write API — Cloudflare Worker

GraphQL API running on Cloudflare Workers with D1 database. Handles mutations at runtime.

| Mutation               | Purpose             | Component                                                                                 |
| ---------------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| `createSubscriber`     | Newsletter signup   | `src/components/home/Subscription/index.tsx`                                              |
| `createSubmissionLink` | Submit article link | `src/components/home/Header/SubmitForm.tsx`, `src/components/shared/SubmitForm/index.tsx` |

### Spam protection for public forms

`createSubscriber` and `createSubmissionLink` are public, so they are guarded by `packages/api/src/spam-protection.ts`:

1. **Honeypot** — both forms render a hidden `website` field. Submissions that fill it in get a fake success response and are not stored. Always on.
2. **Rate limiting** — 5 requests per minute per client IP (`CF-Connecting-IP`) per form, via the [Workers Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) binding `FORM_RATE_LIMITER` in `packages/api/wrangler.jsonc`. Always on in deployed workers; needs no dashboard setup. Skipped when the binding or client IP is missing, and in e2e tests (`E2E_TEST`).
3. **Cloudflare Turnstile** — optional, off unless configured. To turn it on, create a Turnstile widget (Managed mode) in the Cloudflare dashboard for `graphqlweekly.com` (and preview hostnames, if wanted), then:

| Variable                    | Where                                                                                                                    | Purpose                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `PUBLIC_TURNSTILE_SITE_KEY` | Web build env (GitHub Actions repository variable, passed to the build in `ci.yml`)                                      | Renders the Turnstile widget on both forms. Unset: no widget, no script.       |
| `TURNSTILE_SECRET_KEY`      | API worker secret: `cd packages/api && bunx wrangler secret put TURNSTILE_SECRET_KEY` (add `--env preview` for previews) | API verifies tokens with siteverify. Unset: the API skips the Turnstile check. |

Set the site key and deploy the website **before** setting the secret: once the secret is set, the API rejects submissions without a valid token. To turn Turnstile off again, delete the secret first, then unset the site key.

### Newsletter Subscribers

`createSubscriber` saves the sign-up to the D1 `Subscriber` table and then, in the background (`ctx.waitUntil`), upserts the email into the Mailchimp list the newsletter is sent to (`packages/api/src/services/mailchimp.ts`). New members are added as `pending`, so Mailchimp sends a confirmation email (double opt-in); existing members keep their status. If the Mailchimp call fails, the error is logged and the sign-up still succeeds. Without `MAILCHIMP_API_KEY` (local dev, e2e) nothing is sent to Mailchimp.

To copy subscribers already in D1 to Mailchimp (one-off backfill, safe to re-run):

```bash
cd packages/api
bun run scripts/backfill-mailchimp-subscribers.ts --remote --dry-run  # list what would be sent
MAILCHIMP_API_KEY=... bun run scripts/backfill-mailchimp-subscribers.ts --remote
```

Use `--local` or `--staging` to read another D1 database. `MAILCHIMP_SERVER_PREFIX` defaults to `us13`.

## CI/CD

GitHub Actions runs lint, typecheck, and tests on every PR. On merge to `main`, all packages deploy to Cloudflare.

PRs with changes get preview deployments at `https://{branch-slug}-api.graphqlweekly.com` (and equivalent for CMS/web). CI links them from a PR comment and as GitHub Deployments (`preview-web`, `preview-cms`, `preview-api`) on the PR.

Publishing an issue in the CMS makes the API worker send a `cms-publish` [`repository_dispatch`](https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event) to this repo (it needs a `GITHUB_TOKEN` worker secret with access to this repository). That runs the CI workflow on `main`, which rebuilds and deploys the site with the new issue. No commit is pushed, so branch protection doesn't get in the way.

**Required secrets:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `TURBO_TOKEN`, `TURBO_TEAM`

## CMS (Curator App)

Internal tool for curating newsletter issues at `packages/cms`.

**Stack:** Astro + React, TanStack Query, Tailwind CSS, Cloudflare Workers

### Access Control

CMS requires GitHub authentication. Access is granted to users with **Triage**, **Write**, **Maintain**, or **Admin** permissions on the `graphql-hive/graphql-weekly` repository.

To grant someone CMS access, add them as a collaborator to the repo with at least Triage permissions.

## Email Templates

Email templates are built with [react-email](https://react.email/).

```bash
bun run email  # Start dev server with live preview
```

Templates live in `src/email/templates/`.
Each template default exports a React component with optional `PreviewProps` for the dev server.
