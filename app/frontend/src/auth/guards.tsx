import { Navigate, Outlet } from 'react-router'
import { useMe } from '../api/me'
import { LoadingPage } from '../pages/LoadingPage'
import { ProblemPage } from '../pages/ProblemPage'
import { useSession } from './SessionProvider'

// These choose which page to show. The real lock is in the backend and the
// database, which check every request again.

// For signed-in people. It also loads their profile.
export function RequireSession() {
  const { ready, session } = useSession()
  const me = useMe()

  if (!ready) return <LoadingPage />
  if (!session) return <Navigate to="/" replace />
  if (me.data) return <Outlet />
  if (me.isError) return <ProblemPage onRetry={() => void me.refetch()} />
  return <LoadingPage />
}

// For people who have finished setup. Always used inside RequireSession.
export function RequireProfile() {
  const me = useMe()
  return me.data?.profile ? <Outlet /> : <Navigate to="/setup" replace />
}
