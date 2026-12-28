import type { Session } from '@supabase/auth-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, use, useEffect, useState } from 'react'
import { isDemo } from '../lib/isDemo'
import { auth, cameFromGoogle } from './supabase'

type SessionState = {
  // False until we know if someone is signed in.
  ready: boolean
  session: Session | null
  signInFailed: boolean
}

// The demo always has the same made-up person, also when someone is signed in.
const firstState: SessionState = {
  ready: isDemo,
  session: isDemo ? ({ user: { id: 'demo' } } as Session) : null,
  signInFailed: false,
}

const SessionContext = createContext(firstState)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(firstState)
  const queryClient = useQueryClient()

  useEffect(() => {
    if (isDemo) return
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
