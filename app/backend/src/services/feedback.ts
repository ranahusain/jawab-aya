import { databaseError } from './databaseErrors.js'
import { visitorClient } from './supabase.js'

export type Feedback = {
  rating: 'easy' | 'okay' | 'confusing'
  message: string
  contact: string
  fromDemo: boolean
}

// Sent as a visitor, so the database never learns which user wrote it.
export async function sendFeedback({ rating, message, contact, fromDemo }: Feedback) {
  const { error } = await visitorClient.rpc('send_feedback', {
    p_rating: rating,
    p_message: message,
    p_contact: contact,
    p_from_demo: fromDemo,
  })
  if (error) throw databaseError('Could not save the feedback', error)
}
