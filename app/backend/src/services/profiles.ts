import { z } from 'zod'
import { HttpError } from '../middleware/errors.js'
import type { UserClient } from './supabase.js'

const columns = 'display_name, reminder_days, consented_at'

const profileRow = z
  .object({ display_name: z.string(), reminder_days: z.number(), consented_at: z.string() })
  .transform((row) => ({
    displayName: row.display_name,
    reminderDays: row.reminder_days,
    consentedAt: row.consented_at,
  }))

export type Profile = z.output<typeof profileRow>

// The database shows each user only their own row, so no filter is needed.
export async function getProfile(db: UserClient): Promise<Profile | null> {
  const { data, error } = await db.from('profiles').select(columns).maybeSingle()
  if (error) throw new Error('Could not read the profile', { cause: error })
  return data && profileRow.parse(data)
}

// The database sets the user and the consent time by itself.
export async function createProfile(db: UserClient, displayName: string): Promise<Profile> {
  const { data, error } = await db
    .from('profiles')
    .insert({ display_name: displayName })
    .select(columns)
    .single()
  if (!error) return profileRow.parse(data)

  // Already there, for example after a double click or in a second tab.
  if (error.code === '23505') {
    const profile = await getProfile(db)
    if (profile) return profile
  }
  // The account was deleted, but the login token is still valid for a while.
  if (error.code === '23503') throw new HttpError(401, 'Please sign in again')
  throw new Error('Could not save the profile', { cause: error })
}
