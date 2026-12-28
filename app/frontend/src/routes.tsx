import type { RouteObject } from 'react-router'
import { RequireProfile, RequireSession } from './auth/guards'
import { AppLayout } from './components/layout/AppLayout'
import { AddApplication } from './pages/application/AddApplication'
import { EditApplication } from './pages/application/EditApplication'
import { ApplicationsPage } from './pages/applications/ApplicationsPage'
import { DetailsPage } from './pages/details/DetailsPage'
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
              // The form opens on top of the page the user came from.
              {
                path: '/home',
                element: <ComingSoonPage title="Home" addPath="/home/add" />,
                children: [{ path: 'add', element: <AddApplication backTo="/home" /> }],
              },
              {
                path: '/applications',
                element: <ApplicationsPage />,
                children: [{ path: 'new', element: <AddApplication backTo="/applications" /> }],
              },
              {
                path: '/applications/:id',
                Component: DetailsPage,
                children: [{ path: 'edit', Component: EditApplication }],
              },
              { path: '/settings', Component: SettingsPage },
            ],
          },
        ],
      },
    ],
  },
  { Component: AppLayout, children: [...devRoutes, { path: '*', Component: NotFoundPage }] },
]
