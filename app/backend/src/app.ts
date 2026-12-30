import express from 'express'
import { handleError, notFound } from './middleware/errors.js'
import { adminRouter } from './routes/admin.js'
import { applicationsRouter } from './routes/applications.js'
import { companiesRouter } from './routes/companies.js'
import { feedbackRouter } from './routes/feedback.js'
import { healthRouter } from './routes/health.js'
import { homeRouter } from './routes/home.js'
import { meRouter } from './routes/me.js'

const app = express()

app.disable('x-powered-by')
app.use(express.json({ limit: '100kb' }))

app.use('/api/health', healthRouter)
app.use('/api/me', meRouter)
app.use('/api/home', homeRouter)
app.use('/api/companies', companiesRouter)
app.use('/api/applications', applicationsRouter)
app.use('/api/feedback', feedbackRouter)
app.use('/api/admin', adminRouter)

app.use(notFound)
app.use(handleError)

export default app
