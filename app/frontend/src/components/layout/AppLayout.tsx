import { Outlet, ScrollRestoration } from 'react-router'
import styles from './AppLayout.module.css'
import { Navbar } from './Navbar'

// The background circles and the menu around every signed-in page.
export function AppLayout() {
  return (
    <div className={styles.layout}>
      <div aria-hidden="true" className={styles.shapes}>
        <span className={styles.yellow} />
        <span className={styles.grey} />
        <span className={styles.light} />
      </div>
      <div className={styles.inner}>
        <Navbar />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  )
}
