import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../middleware/requireUser.js'
import { getCompany, listCities, listCompanies, searchCompanies } from '../services/companies.js'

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
