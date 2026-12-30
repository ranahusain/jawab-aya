import type { ReactNode } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import styles from './AppLayout.module.css'

// The background circles, a bar and the page itself.
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.layout}>
      <div aria-hidden="true" className={styles.shapes}>
        <span className={styles.yellow} />
        <span className={styles.grey} />
        <span className={styles.light} />
      </div>
      <div className={styles.inner}>
        {children}
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  )
}
