import { Router } from 'express'
import { requireUser } from '../middleware/requireUser.js'
import { getHome } from '../services/home.js'

export const homeRouter = Router()

homeRouter.use(requireUser)

homeRouter.get('/', async (_req, res) => {
  res.json(await getHome(res.locals.db))
})
