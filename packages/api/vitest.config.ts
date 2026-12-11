import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    cloudflareTest({
      miniflare: {
        bindings: {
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
