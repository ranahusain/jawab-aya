import { z } from 'zod'

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
})

// Stops the server at startup if a setting is wrong.
export const env = schema.parse(process.env)
