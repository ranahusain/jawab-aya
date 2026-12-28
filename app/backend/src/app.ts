import express from 'express'
import { handleError, notFound } from './middleware/errors.js'
import { healthRouter } from './routes/health.js'

const app = express()

app.disable('x-powered-by')
app.use(express.json({ limit: '100kb' }))

app.use('/api/health', healthRouter)

app.use(notFound)
app.use(handleError)

export default app
