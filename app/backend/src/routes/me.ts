import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../middleware/requireUser.js'
import { isAdmin } from '../services/admin.js'
import { exportList } from '../services/exportList.js'
import { createProfile, deleteAccount, getProfile, updateProfile } from '../services/profiles.js'

export const meRouter = Router()

meRouter.use(requireUser)

// The profile is empty until the user has given consent.
meRouter.get('/', async (_req, res) => {
  res.json({ profile: await getProfile(res.locals.db) })
})

// Only decides if Settings shows the Admin card. The database checks an admin
// again for everything they do.
meRouter.get('/admin', async (_req, res) => {
  res.json({ isAdmin: await isAdmin(res.locals.db) })
})

const displayName = z
  .string('Enter a name')
  .trim()
  .max(50, 'Use 50 characters or fewer')
  .regex(/\p{L}/u, 'Enter a name with at least one letter')
  .regex(/^\P{Cc}*$/u, 'The name has a character that can’t be used')

const consentBody = z.object({
  displayName,
  understood: z.literal(true, 'Tick the box to continue'),
})

meRouter.post('/consent', async (req, res) => {
  const { displayName } = consentBody.parse(req.body)
  res.json({ profile: await createProfile(res.locals.db, displayName) })
})

const changesBody = z
  .object({ displayName, reminderDays: z.literal([7, 14, 21], 'Choose 7, 14 or 21 days') })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'There is nothing to change')

meRouter.patch('/', async (req, res) => {
  const { db, userId } = res.locals
  res.json({ profile: await updateProfile(db, userId, changesBody.parse(req.body)) })
})

meRouter.get('/export', async (_req, res) => {
  res.type('text/csv').attachment('jawab-aya.csv').send(await exportList(res.locals.db))
})

const deleteBody = z.object({ confirm: z.literal('DELETE', 'Type DELETE to confirm') })

meRouter.delete('/', async (req, res) => {
  const { confirm } = deleteBody.parse(req.body ?? {})
  await deleteAccount(res.locals.db, confirm)
  res.json({ deleted: true })
})
