import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'

// An error with a message that is safe to show to the user.
export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string, options?: ErrorOptions) {
    super(message, options)
    this.status = status
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found' })
}

function getStatus(err: unknown): number {
  if (err instanceof ZodError) return 400
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const { status } = err
    if (typeof status === 'number' && status >= 400 && status < 600) return status
  }
  return 500
}

function getMessage(err: unknown, status: number): string {
  if (err instanceof HttpError) return err.message
  if (err instanceof ZodError) return err.issues[0]?.message ?? 'The request is not valid'
  return status >= 500 ? 'Something went wrong' : 'The request is not valid'
}

// One message for each wrong value, so the page can show it under the right field.
function getFields(err: unknown): Record<string, string> | undefined {
  if (!(err instanceof ZodError)) return undefined
  const fields: Record<string, string> = {}
  for (const issue of err.issues) {
    const field = issue.path[0]
    if (typeof field === 'string') fields[field] ??= issue.message
  }
  return fields
}

// Express needs all four parameters to treat this as an error handler.
export const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err)
    return
  }
  const status = getStatus(err)
  // Details stay in the server log. The user gets a plain message.
  if (status >= 500) console.error(err)
  res.status(status).json({ error: getMessage(err, status), fields: getFields(err) })
}
