import type { RouteObject } from 'react-router'
import { RequireProfile, RequireSession } from './auth/guards'
import { AppLayout } from './components/layout/AppLayout'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SettingsPage } from './pages/SettingsPage'
import { SetupPage } from './pages/setup/SetupPage'
import { WelcomePage } from './pages/welcome/WelcomePage'

// A page with every shared part on it, only on your own computer.
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: '/parts', lazy: async () => ({ Component: (await import('./pages/dev/PartsPage')).PartsPage }) }]
  : []

export const routes: RouteObject[] = [
  { path: '/', Component: WelcomePage },
  {
    Component: RequireSession,
    children: [
      { path: '/setup', Component: SetupPage },
      {
        Component: RequireProfile,
        children: [
          {
            Component: AppLayout,
            children: [
              { path: '/home', element: <ComingSoonPage title="Home" /> },
              { path: '/applications', element: <ComingSoonPage title="My applications" /> },
              { path: '/applications/new', element: <ComingSoonPage title="Add application" /> },
              { path: '/settings', Component: SettingsPage },
            ],
          },
        ],
      },
    ],
  },
  { Component: AppLayout, children: [...devRoutes, { path: '*', Component: NotFoundPage }] },
]
