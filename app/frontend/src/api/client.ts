import { auth, signOut } from '../auth/supabase'

// What the backend sends when it refuses a request.
type Refusal = {
  error?: string
  // A message for each wrong field.
  fields?: Record<string, string>
  // The earlier application, when the user applied for the same thing before.
  repeat?: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly details: Refusal

  constructor(status: number, details: Refusal) {
    super(details.error ?? 'Something went wrong')
    this.status = status
    this.details = details
  }
}

type Options = { method?: string; body?: unknown; signal?: AbortSignal }

// Every request to the backend goes through this function.
async function send(path: string, { method = 'GET', body, signal }: Options = {}) {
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
  if (response.ok) return response

  // The login is no longer valid, so go back to the Welcome page.
  if (response.status === 401) await signOut()
  const answer = (await response.json().catch(() => null)) as Refusal | null
  throw new ApiError(response.status, answer ?? {})
}

export async function api<T>(path: string, options?: Options) {
  const response = await send(path, options)
  return (await response.json()) as T
}

// Saves a file from the backend on the user's device.
export async function download(path: string, fileName: string) {
  const response = await send(path)
  const address = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = address
  link.download = fileName
  link.click()
  // Some browsers need the address a little longer than the click.
  setTimeout(() => URL.revokeObjectURL(address), 60_000)
}
