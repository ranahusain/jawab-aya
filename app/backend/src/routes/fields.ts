import { z } from 'zod'

// Rules that several forms share.

export const date = (message: string) =>
  z.iso.date(message).refine((value) => value >= '2000-01-01', 'Enter a date after 1999')

// Text the user may leave empty.
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max.toLocaleString('en')} characters or fewer`)
    .transform((text) => text || undefined)
    .optional()

// A web address the user may leave empty.
export const link = (max: number) =>
  z
    .string()
    .trim()
    // People often leave out the first part of a link.
    .transform((text) => (text && !text.includes('://') ? `https://${text}` : text))
    .pipe(
      z.union([
        z.literal(''),
        z
          .url({ protocol: /^https?$/, hostname: z.regexes.domain, error: 'Enter a link such as https://example.com' })
          .max(max, 'This link is too long'),
      ]),
    )
    .transform((text) => text || undefined)
    .optional()
