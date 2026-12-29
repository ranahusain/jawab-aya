import { useMutation } from '@tanstack/react-query'
import { isDemo } from '../lib/isDemo'
import { ApiError } from './client'

export type Rating = 'easy' | 'okay' | 'confusing'
export type Feedback = { rating: Rating; message: string; contact: string }

export function useSendFeedback() {
  return useMutation({
    mutationFn: send,
    // Without internet it fails at once, instead of waiting for a connection.
    networkMode: 'always',
  })
}

// Doesn't use the shared api function. That one adds the login, but feedback is
// anonymous, and in the demo it would never leave the browser.
async function send(feedback: Feedback) {
  const response = await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...feedback, fromDemo: isDemo }),
    signal: AbortSignal.timeout(20_000),
  })
  if (response.ok) return
  const answer = (await response.json().catch(() => null)) as { error?: string } | null
  throw new ApiError(response.status, answer ?? {})
}
