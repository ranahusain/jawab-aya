import { z } from 'zod'

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  // Only the publishable key belongs here, never a secret key.
  SUPABASE_PUBLISHABLE_KEY: z.string().startsWith('sb_publishable_'),
})

// Stops the server at startup if a setting is missing or wrong.
export const env = schema.parse(process.env)
