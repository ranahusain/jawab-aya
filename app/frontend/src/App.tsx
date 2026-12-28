import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { queryClient } from './api/queryClient'
import { SessionProvider } from './auth/SessionProvider'
import { isDemo } from './lib/isDemo'
import { demoRoutes, routes } from './routes'

// In the demo, every link on the same pages stays under /demo.
const router = isDemo ? createBrowserRouter(demoRoutes, { basename: '/demo' }) : createBrowserRouter(routes)

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>
  )
}
