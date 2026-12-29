import { Router } from 'express'
import { z } from 'zod'
import { sendFeedback } from '../services/feedback.js'

export const feedbackRouter = Router()

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    // Line breaks and tabs are fine. The database can't save other control characters.
    .regex(/^(?:[\n\r\t]|[^\p{Cc}\p{Cs}])*$/u, 'The text has a character that can’t be used')

const feedbackBody = z.object({
  rating: z.enum(['easy', 'okay', 'confusing'], 'Choose one first'),
  message: text(1000).default(''),
  contact: text(100).default(''),
  fromDemo: z.boolean().default(false),
})

// Needs no login, because people also send feedback from the demo.
feedbackRouter.post('/', async (req, res) => {
  await sendFeedback(feedbackBody.parse(req.body ?? {}))
  res.status(201).json({ sent: true })
})
