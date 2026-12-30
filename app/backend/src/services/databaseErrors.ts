import type { PostgrestError } from '@supabase/supabase-js'
import { HttpError } from '../middleware/errors.js'

// The database answers with short codes. These are the sentences for the user.
const messages: Record<string, { status: number; message: string }> = {
  not_signed_in: { status: 401, message: 'Please sign in again' },
  not_confirmed: { status: 400, message: 'Type DELETE to confirm' },
  setup_needed: { status: 403, message: 'Finish setup first' },
  company_required: { status: 400, message: 'Enter the company name' },
  company_not_found: { status: 400, message: 'Choose the company again' },
  date_in_future: { status: 400, message: 'The date can’t be in the future' },
  application_not_found: { status: 404, message: 'This application doesn’t exist' },
  date_after_status: { status: 400, message: 'This date is after a later entry in the timeline' },
  status_before_application: { status: 400, message: 'The date can’t be before you applied' },
  too_many_status_changes: { status: 400, message: 'The status was changed too many times' },
  status_not_found: { status: 409, message: 'This change was already undone' },
  first_status_stays: { status: 400, message: 'The first status can’t be undone' },
  daily_limit: { status: 429, message: 'You can add 30 applications a day. Try again tomorrow.' },
  reason_required: { status: 400, message: 'Choose what is wrong first' },
  report_limit: { status: 429, message: 'You can send 5 reports a day. Try again tomorrow.' },
  not_admin: { status: 403, message: 'Only admins can do this' },
  company_exists: { status: 409, message: 'This name and city are already listed. Merge the two instead.' },
  report_not_found: { status: 409, message: 'This report was already checked' },
  record_exists: { status: 409, message: 'This person already has a record for this company' },
  record_not_found: { status: 404, message: 'This record was already deleted' },
  feedback_limit: { status: 429, message: 'We got a lot of feedback today. Please try again tomorrow.' },
}

// Turns a database error into one we can show. Unknown ones stay in the log.
export function databaseError(action: string, error: PostgrestError): Error {
  const known = messages[error.message]
  if (known) return new HttpError(known.status, known.message)
  return new Error(action, { cause: error })
}
