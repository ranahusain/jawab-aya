import { auth, signOut } from '../auth/supabase'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Options = { method?: string; body?: unknown; signal?: AbortSignal }

// Every request to the backend goes through this function.
export async function api<T>(path: string, { method = 'GET', body, signal }: Options = {}): Promise<T> {
  // Supabase renews the login token when it is old.
  const { data } = await auth.getSession()
  const headers = new Headers()
  if (data.session) headers.set('Authorization', `Bearer ${data.session.access_token}`)
  if (body !== undefined) headers.set('Content-Type', 'application/json')

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })
  if (response.ok) return (await response.json()) as T

  // The login is no longer valid, so go back to the Welcome page.
  if (response.status === 401) await signOut()
  const answer = (await response.json().catch(() => null)) as { error?: string } | null
  throw new ApiError(response.status, answer?.error ?? 'Something went wrong')
}
