import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { RequestHandler } from 'express'
import { authClient, createUserClient, type UserClient } from '../services/supabase.js'
import { HttpError } from './errors.js'

declare global {
  namespace Express {
    interface Locals {
      // Talks to the database as the signed-in user. Set by requireUser.
      db: UserClient
      userId: string
    }
  }
}

// Lets a request through only with a real login token from our Supabase project.
export const requireUser: RequestHandler = async (req, res, next) => {
  // Private answers must never be kept by a browser or a server in between.
  res.set('Cache-Control', 'private, no-store')

  const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') ?? '')?.[1]
  if (!token) throw new HttpError(401, 'Please sign in')

  // Checks the signature and the expiry time.
  const { data, error } = await authClient.auth.getClaims(token).catch((cause: unknown) => ({
    data: null,
    error: cause,
  }))
  // A connection problem is not the user's fault, so it must not sign them out.
  if (isAuthRetryableFetchError(error)) {
    throw new HttpError(503, 'Please try again in a moment', { cause: error })
  }
  if (data?.claims.role !== 'authenticated') throw new HttpError(401, 'Please sign in again')

  res.locals.db = createUserClient(token)
  res.locals.userId = data.claims.sub
  next()
}
