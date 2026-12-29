import type { Session } from '@supabase/auth-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, use, useEffect, useState } from 'react'
import { isDemo } from '../lib/isDemo'
import { auth, signInFinished } from './supabase'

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
    let isOpen = true
    let isFinished = false
    const { data } = auth.onAuthStateChange((event, session) => {
      // The next person on this device must not see saved data.
      if (event === 'SIGNED_OUT') queryClient.clear()
      // Someone who comes back from Google is not signed in yet, so wait.
      if (session || isFinished) setState({ ready: true, session, signInFailed: false })
    })
    void signInFinished.then(async (worked) => {
      const { data: current } = await auth.getSession()
      isFinished = true
      if (isOpen) setState({ ready: true, session: current.session, signInFailed: !worked })
    })
    return () => {
      isOpen = false
      data.subscription.unsubscribe()
    }
  }, [queryClient])

  return <SessionContext value={state}>{children}</SessionContext>
}

export function useSession() {
  return use(SessionContext)
}
