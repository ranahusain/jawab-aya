import { Router } from 'express'
import { isSupabaseReady } from '../services/supabase.js'

export const healthRouter = Router()

healthRouter.get('/', async (_req, res) => {
  const ready = await isSupabaseReady()
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'error',
    message: ready ? 'The backend and Supabase are connected' : 'The backend can’t reach Supabase',
  })
})
