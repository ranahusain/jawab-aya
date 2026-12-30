import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../middleware/requireUser.js'
import { getCompany, listCities, listCompanies, reportCompany, searchCompanies } from '../services/companies.js'
import { optionalText } from './fields.js'

export const companiesRouter = Router()

companiesRouter.use(requireUser)

const yes = z.literal('yes').optional().transform(Boolean)

const listQuery = z.object({
  search: z.string().trim().max(120).optional(),
  city: z.string().trim().max(60).optional(),
  paid: yes,
  scored: yes,
  sort: z.enum(['name', 'reply_rate', 'fastest']).default('name'),
  page: z.coerce.number().int().min(0).max(1000).default(0),
})

companiesRouter.get('/', async (req, res) => {
  res.json(await listCompanies(res.locals.db, listQuery.parse(req.query)))
})

const searchQuery = z.object({ q: z.string().trim().min(2).max(120) })

companiesRouter.get('/search', async (req, res) => {
  const { q } = searchQuery.parse(req.query)
  res.json({ companies: await searchCompanies(res.locals.db, q) })
})

companiesRouter.get('/cities', async (_req, res) => {
  res.json({ cities: await listCities(res.locals.db) })
})

companiesRouter.get('/:id', async (req, res) => {
  res.json({ company: await getCompany(res.locals.db, req.params.id) })
})

const reportBody = z.object({
  reason: z.enum(['details_wrong', 'score_wrong', 'listed_twice', 'works_here'], 'Choose one first'),
  message: optionalText(1000),
})

companiesRouter.post('/:id/reports', async (req, res) => {
  const { reason, message } = reportBody.parse(req.body ?? {})
  await reportCompany(res.locals.db, z.uuid().parse(req.params.id), reason, message)
  res.status(201).json({ sent: true })
})
