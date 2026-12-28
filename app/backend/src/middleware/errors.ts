import type { ErrorRequestHandler, RequestHandler } from 'express'

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found' })
}

function getStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const { status } = err
    if (typeof status === 'number' && status >= 400 && status < 600) return status
  }
  return 500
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
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong' : 'The request is not valid',
  })
}
