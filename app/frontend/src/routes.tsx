import type { RouteObject } from 'react-router'
import { AppLayout } from './components/layout/AppLayout'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { StatusPage } from './pages/StatusPage'

// A page with every shared part on it, only on your own computer.
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: '/parts', lazy: async () => ({ Component: (await import('./pages/dev/PartsPage')).PartsPage }) }]
  : []

export const routes: RouteObject[] = [
  { path: '/', Component: StatusPage },
  {
    Component: AppLayout,
    children: [
      { path: '/home', element: <ComingSoonPage title="Home" /> },
      { path: '/applications', element: <ComingSoonPage title="My applications" /> },
      { path: '/settings', element: <ComingSoonPage title="Settings" /> },
      ...devRoutes,
      { path: '*', Component: NotFoundPage },
    ],
  },
]
