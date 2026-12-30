import { type Request, Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../middleware/requireUser.js'
import {
  addRecord,
  checkReport,
  deleteRecord,
  getAdminPage,
  getHistory,
  markNotDuplicate,
  mergeCompanies,
  pauseScore,
  refreshScores,
  rejectCompany,
  saveCompany,
} from '../services/admin.js'
import { date, link, optionalText } from './fields.js'

// Everything here is refused by the database when the user is not an admin.
export const adminRouter = Router()

adminRouter.use(requireUser)

const companyId = (req: Request) => z.uuid().parse(req.params.id)
const number = (req: Request) => z.coerce.number().int().positive().parse(req.params.id)
const done = { done: true }

adminRouter.get('/', async (_req, res) => {
  res.json(await getAdminPage(res.locals.db))
})

const historyQuery = z.object({
  companies: z.string().transform((ids) => ids.split(',')).pipe(z.array(z.uuid()).min(1).max(2)),
})

adminRouter.get('/history', async (req, res) => {
  const { companies } = historyQuery.parse(req.query)
  res.json({ history: await getHistory(res.locals.db, companies) })
})

const name = z.string().trim().min(1, 'Enter the company name').max(120, 'Use 120 characters or fewer')
const companyBody = z.object({ name, city: optionalText(60), website: link(300) })

adminRouter.put('/companies/:id', async (req, res) => {
  await saveCompany(res.locals.db, companyId(req), companyBody.parse(req.body ?? {}))
  res.json(done)
})

adminRouter.post('/companies/:id/reject', async (req, res) => {
  await rejectCompany(res.locals.db, companyId(req))
  res.json(done)
})

const otherBody = z.object({ otherId: z.uuid('Choose the other company from the list') })

// The company in the address stays, and the other one becomes another name.
adminRouter.post('/companies/:id/merge', async (req, res) => {
  await mergeCompanies(res.locals.db, companyId(req), otherBody.parse(req.body ?? {}).otherId)
  res.json(done)
})

adminRouter.post('/companies/:id/not-duplicate', async (req, res) => {
  await markNotDuplicate(res.locals.db, companyId(req), otherBody.parse(req.body ?? {}).otherId)
  res.json(done)
})

const pauseBody = z.object({ paused: z.boolean() })

adminRouter.post('/companies/:id/pause', async (req, res) => {
  await pauseScore(res.locals.db, companyId(req), pauseBody.parse(req.body ?? {}).paused)
  res.json(done)
})

adminRouter.post('/reports/:id/check', async (req, res) => {
  await checkReport(res.locals.db, number(req))
  res.json(done)
})

const recordBody = z.object({
  companyId: z.uuid().optional(),
  companyName: name,
  companyCity: optionalText(60),
  // Letters and numbers only, so nobody writes a full name here.
  personCode: z.string().trim().regex(/^[a-z]{1,3}\d{1,5}$/i, 'Use a code such as P1, not a name'),
  dateApplied: date('Enter the date they applied'),
  repliedOn: date('Enter the date of the reply').optional(),
  type: z.enum(['job', 'internship']).optional(),
  pay: z.enum(['paid', 'unpaid', 'not_sure']).optional(),
  agreed: z.literal(true, 'Tick the box to continue'),
})

adminRouter.post('/records', async (req, res) => {
  const { agreed: _agreed, ...record } = recordBody.parse(req.body ?? {})
  await addRecord(res.locals.db, record)
  res.status(201).json(done)
})

adminRouter.delete('/records/:id', async (req, res) => {
  await deleteRecord(res.locals.db, number(req))
  res.json(done)
})

adminRouter.post('/scores/refresh', async (_req, res) => {
  await refreshScores(res.locals.db)
  res.json(done)
})
