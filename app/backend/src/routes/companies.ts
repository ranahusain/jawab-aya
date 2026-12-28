import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../middleware/requireUser.js'
import { searchCompanies } from '../services/companies.js'

export const companiesRouter = Router()

companiesRouter.use(requireUser)

const searchQuery = z.object({ q: z.string().trim().min(2).max(120) })

companiesRouter.get('/search', async (req, res) => {
  const { q } = searchQuery.parse(req.query)
  res.json({ companies: await searchCompanies(res.locals.db, q) })
})
