import { apiGet } from './client'

export type Health = { status: string; message: string }

export function getHealth(signal?: AbortSignal) {
  return apiGet<Health>('/health', signal)
}
