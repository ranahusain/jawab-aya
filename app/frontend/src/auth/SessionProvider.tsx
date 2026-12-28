import type { Session } from '@supabase/auth-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, use, useEffect, useState } from 'react'
import { auth, cameFromGoogle } from './supabase'

type SessionState = {
  // False until we know if someone is signed in.
  ready: boolean
  session: Session | null
  signInFailed: boolean
}

const SessionContext = createContext<SessionState>({ ready: false, session: null, signInFailed: false })

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ ready: false, session: null, signInFailed: false })
  const queryClient = useQueryClient()

  useEffect(() => {
    const { data } = auth.onAuthStateChange((event, session) => {
      // The first event comes after Supabase has checked the answer from Google.
      const signInFailed = event === 'INITIAL_SESSION' && cameFromGoogle && !session
      // Without this, a refresh would show the old error again.
      if (signInFailed) window.history.replaceState(window.history.state, '', '/')
      // The next person on this device must not see saved data.
      if (event === 'SIGNED_OUT') queryClient.clear()
      setState({ ready: true, session, signInFailed })
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])

  return <SessionContext value={state}>{children}</SessionContext>
}

export function useSession() {
  return use(SessionContext)
}
