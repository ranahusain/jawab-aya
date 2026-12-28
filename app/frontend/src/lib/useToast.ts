import { type ComponentProps, useEffect, useState } from 'react'
import type { Toast } from '../components/ui/Toast'

export type Message = ComponentProps<typeof Toast>

// A message that goes away after ten seconds.
export function useToast() {
  const [toast, setToast] = useState<Message>()

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(undefined), 10_000)
    return () => clearTimeout(timer)
  }, [toast])

  return [toast, setToast] as const
}
