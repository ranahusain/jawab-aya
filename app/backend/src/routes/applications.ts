import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../middleware/errors.js'
import { requireUser } from '../middleware/requireUser.js'
import {
  askAgainLater,
  createApplication,
  deleteApplication,
  findRepeat,
  getApplication,
  listApplications,
  saveStatus,
  undoStatus,
  updateApplication,
} from '../services/applications.js'
import { makeCalendarFile } from '../services/calendar.js'
import { daysAgo } from '../services/dates.js'

export const applicationsRouter = Router()

applicationsRouter.use(requireUser)

const sources = z.enum(['linkedin', 'rozee', 'email', 'company_website', 'referral', 'other'])
const statuses = z.enum(['applied', 'replied', 'interview', 'offer', 'rejected', 'no_reply', 'withdrawn'])

const notFound = () => new HttpError(404, 'This application doesn’t exist')

const applicationId = z.uuid().catch(() => {
  throw notFound()
})

const date = (message: string) =>
  z.iso.date(message).refine((value) => value >= '2000-01-01', 'Enter a date after 1999')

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

const formBody = z.object({
  companyId: z.uuid().optional(),
  companyName: z.string().trim().min(1, 'Enter the company name').max(120, 'Use 120 characters or fewer'),
  role: z.string().trim().min(1, 'Enter the role you applied for').max(120, 'Use 120 characters or fewer'),
  dateApplied: date('Enter the date you applied'),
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
})

// saveAnyway is sent after the user has seen the repeat warning.
const newApplicationBody = formBody.extend({ saveAnyway: z.boolean().optional() })

const statusBody = z.object({
  status: statuses,
  happenedOn: date('Enter the date of this update').optional(),
  interviewAt: z.iso.datetime({ offset: true, error: 'Enter the interview date and time' }).nullable().optional(),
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
  if (!application) throw notFound()
  res.json({ application })
})

// The whole form is sent, so an empty value clears the old one.
applicationsRouter.put('/:id', async (req, res) => {
  const id = applicationId.parse(req.params.id)
  await updateApplication(res.locals.db, id, formBody.parse(req.body))
  res.json({ application: await getApplication(res.locals.db, id) })
})

applicationsRouter.delete('/:id', async (req, res) => {
  const isDeleted = await deleteApplication(res.locals.db, applicationId.parse(req.params.id))
  if (!isDeleted) throw notFound()
  res.json({ deleted: true })
})

applicationsRouter.get('/:id/calendar', async (req, res) => {
  const application = await getApplication(res.locals.db, applicationId.parse(req.params.id))
  if (!application) throw notFound()
  const { interviewAt } = application
  if (!interviewAt) throw new HttpError(404, 'This application has no interview time')
  res
    .type('text/calendar')
    .attachment('interview.ics')
    .send(makeCalendarFile({ ...application, interviewAt }))
})

applicationsRouter.post('/:id/status', async (req, res) => {
  const id = applicationId.parse(req.params.id)
  res.json(await saveStatus(res.locals.db, id, statusBody.parse(req.body)))
})

applicationsRouter.post('/:id/undo', async (req, res) => {
  applicationId.parse(req.params.id)
  const { eventId } = z.object({ eventId: z.number().int().positive() }).parse(req.body)
  res.json({ status: await undoStatus(res.locals.db, eventId) })
})

applicationsRouter.post('/:id/not-yet', async (req, res) => {
  const id = applicationId.parse(req.params.id)
  res.json({ askAgainOn: await askAgainLater(res.locals.db, id) })
})
