import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../middleware/errors.js'
import { requireUser } from '../middleware/requireUser.js'
import { createApplication, findRepeat, getApplication } from '../services/applications.js'

export const applicationsRouter = Router()

applicationsRouter.use(requireUser)

// Text the user may leave empty.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max.toLocaleString('en')} characters or fewer`)
    .transform((text) => text || undefined)
    .optional()

const jobLink = z
  .string()
  .trim()
  // People often leave out the first part of a link.
  .transform((text) => (text && !text.includes('://') ? `https://${text}` : text))
  .pipe(
    z.union([
      z.literal(''),
      z
        .url({ protocol: /^https?$/, hostname: z.regexes.domain, error: 'Enter a link such as https://example.com' })
        .max(2000, 'This link is too long'),
    ]),
  )
  .transform((text) => text || undefined)
  .optional()

const newApplicationBody = z.object({
  companyId: z.uuid().optional(),
  companyName: z.string().trim().min(1, 'Enter the company name').max(120, 'Use 120 characters or fewer'),
  role: z.string().trim().min(1, 'Enter the role you applied for').max(120, 'Use 120 characters or fewer'),
  dateApplied: z.iso
    .date('Enter the date you applied')
    .refine((date) => date >= '2000-01-01', 'Enter a date after 1999'),
  type: z.enum(['job', 'internship']).optional(),
  source: z.enum(['linkedin', 'rozee', 'email', 'company_website', 'referral', 'other']).optional(),
  pay: z.enum(['paid', 'unpaid', 'not_sure']).optional(),
  monthlyAmount: z
    .number('Enter the amount in numbers')
    .int('Enter a whole number')
    .min(0, 'Enter the amount in numbers')
    .max(10_000_000, 'This amount is too large')
    .optional(),
  jobLink,
  jobDescription: optionalText(20_000),
  cvLabel: optionalText(60),
  contact: optionalText(120),
  notes: optionalText(5000),
  // Sent after the user has seen the repeat warning.
  saveAnyway: z.boolean().optional(),
})

applicationsRouter.post('/', async (req, res) => {
  const { saveAnyway, ...application } = newApplicationBody.parse(req.body)
  const { db } = res.locals

  if (!saveAnyway) {
    const repeat = await findRepeat(db, application)
    if (repeat) {
      res.status(409).json({ error: 'You already applied for this', repeat })
      return
    }
  }

  const id = await createApplication(db, application)
  res.status(201).json({ application: await getApplication(db, id) })
})

applicationsRouter.get('/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id)
  const application = id.success ? await getApplication(res.locals.db, id.data) : null
  if (!application) throw new HttpError(404, 'This application doesn’t exist')
  res.json({ application })
})
