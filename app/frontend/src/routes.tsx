import { Navigate, type RouteObject } from 'react-router'
import { RequireProfile, RequireSession } from './auth/guards'
import { AdminLayout } from './components/layout/AdminLayout'
import { AppLayout } from './components/layout/AppLayout'
import { AddApplication, AddToCompany } from './pages/application/AddApplication'
import { EditApplication } from './pages/application/EditApplication'
import { ApplicationsPage } from './pages/applications/ApplicationsPage'
import { CompaniesPage } from './pages/companies/CompaniesPage'
import { CompanyPage } from './pages/company/CompanyPage'
import { DetailsPage } from './pages/details/DetailsPage'
import { HomePage } from './pages/home/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PrivacyPage } from './pages/privacy/PrivacyPage'
import { SettingsPage } from './pages/settings/SettingsPage'
import { SetupPage } from './pages/setup/SetupPage'
import { WelcomePage } from './pages/welcome/WelcomePage'

// A page with every shared part on it, only on your own computer.
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: '/parts', lazy: async () => ({ Component: (await import('./pages/dev/PartsPage')).PartsPage }) }]
  : []

// Used by the app and by the demo.
const trackerRoutes: RouteObject[] = [
  // The form opens on top of the page the user came from.
  {
    path: '/home',
    Component: HomePage,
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
  {
    path: '/companies',
    Component: CompaniesPage,
    children: [{ path: 'add', element: <AddApplication backTo="/companies" /> }],
  },
  {
    path: '/companies/:id',
    Component: CompanyPage,
    children: [{ path: 'add', Component: AddToCompany }],
  },
]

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
            children: [...trackerRoutes, { path: '/settings', Component: SettingsPage }],
          },
          {
            Component: AdminLayout,
            // Loaded only when it is opened, because very few people need it.
            children: [
              { path: '/admin', lazy: async () => ({ Component: (await import('./pages/admin/AdminPage')).AdminPage }) },
            ],
          },
        ],
      },
    ],
  },
  { Component: AppLayout, children: [{ path: '/privacy', Component: PrivacyPage }, ...devRoutes, { path: '*', Component: NotFoundPage }] },
]

// The demo at /demo, without login, setup and settings.
export const demoRoutes: RouteObject[] = [
  { path: '/', element: <Navigate to="/home" replace /> },
  {
    Component: RequireSession,
    children: [{ Component: AppLayout, children: [...trackerRoutes, { path: '*', Component: NotFoundPage }] }],
  },
]
