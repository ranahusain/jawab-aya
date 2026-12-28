import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../middleware/errors.js'
import { requireUser } from '../middleware/requireUser.js'
import {
  addStatus,
  createApplication,
  findRepeat,
  getApplication,
  listApplications,
  undoStatus,
} from '../services/applications.js'
import { daysAgo } from '../services/dates.js'

export const applicationsRouter = Router()

applicationsRouter.use(requireUser)

const sources = z.enum(['linkedin', 'rozee', 'email', 'company_website', 'referral', 'other'])
const statuses = z.enum(['applied', 'replied', 'interview', 'offer', 'rejected', 'no_reply', 'withdrawn'])

const applicationId = z.uuid().catch(() => {
  throw new HttpError(404, 'This application doesn’t exist')
})

const listQuery = z.object({
  search: z.string().trim().max(120).optional(),
  status: statuses.optional(),
  source: sources.optional(),
  date: z.enum(['week', 'month', 'older']).optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
})

// The choices in the Date filter.
const dateRanges = {
  week: () => ({ from: daysAgo(7) }),
  month: () => ({ from: daysAgo(30) }),
  older: () => ({ until: daysAgo(31) }),
}

applicationsRouter.get('/', async (req, res) => {
  const { search, status, source, date, sort, page } = listQuery.parse(req.query)
  const filters = {
    search,
    status,
    source,
    ...(date && dateRanges[date]()),
    oldestFirst: sort === 'oldest',
  }
  res.json(await listApplications(res.locals.db, filters, page))
})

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
  source: sources.optional(),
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
  const application = await getApplication(res.locals.db, applicationId.parse(req.params.id))
  if (!application) throw new HttpError(404, 'This application doesn’t exist')
  res.json({ application })
})

applicationsRouter.post('/:id/status', async (req, res) => {
  const id = applicationId.parse(req.params.id)
  const { status } = z.object({ status: statuses }).parse(req.body)
  res.status(201).json({ eventId: await addStatus(res.locals.db, id, status) })
})

applicationsRouter.post('/:id/undo', async (req, res) => {
  applicationId.parse(req.params.id)
  const { eventId } = z.object({ eventId: z.number().int().positive() }).parse(req.body)
  res.json({ status: await undoStatus(res.locals.db, eventId) })
})
