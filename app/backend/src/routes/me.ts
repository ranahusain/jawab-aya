import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../middleware/requireUser.js'
import { createProfile, getProfile } from '../services/profiles.js'

export const meRouter = Router()

meRouter.use(requireUser)

// The profile is empty until the user has given consent.
meRouter.get('/', async (_req, res) => {
  res.json({ profile: await getProfile(res.locals.db) })
})

const consentBody = z.object({
  displayName: z
    .string('Enter a name')
    .trim()
    .max(50, 'Use 50 characters or fewer')
    .regex(/\p{L}/u, 'Enter a name with at least one letter')
    .regex(/^\P{Cc}*$/u, 'The name has a character that can’t be used'),
  understood: z.literal(true, 'Tick the box to continue'),
})

meRouter.post('/consent', async (req, res) => {
  const { displayName } = consentBody.parse(req.body)
  res.json({ profile: await createProfile(res.locals.db, displayName) })
})
