import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    cloudflareTest({
      miniflare: {
        bindings: {
          BETTER_AUTH_SECRET: 'vitest-only-secret-not-used-anywhere-else',
          // Enables better-auth email/password sign-up so tests can create
          // real sessions (same switch the e2e suite uses).
          E2E_TEST: 'true',
          TEST_MIGRATIONS: await readD1Migrations('migrations'),
        },
        d1Databases: ['graphqlweekly'],
      },
      wrangler: { configPath: './wrangler.jsonc' },
    }),
  ],
  test: {
    setupFiles: ['./src/test-setup.ts'],
  },
})
