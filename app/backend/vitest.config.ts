import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Made-up values, so tests never reach the real project.
    env: {
      SUPABASE_URL: 'http://supabase.test',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    },
  },
})
