import { Link, Outlet, ScrollRestoration } from 'react-router'
import { useSession } from '../../auth/SessionProvider'
import { Brand } from '../ui/Brand'
import styles from './AppLayout.module.css'
import { isDemo } from '../../lib/isDemo'
import { DemoBar } from './DemoBar'
import { Navbar } from './Navbar'

// The background circles and the menu around every page. Visitors have no menu,
// only a way back to the Welcome page.
export function AppLayout() {
  const { ready, session } = useSession()
  return (
    <div className={styles.layout}>
      <div aria-hidden="true" className={styles.shapes}>
        <span className={styles.yellow} />
        <span className={styles.grey} />
        <span className={styles.light} />
      </div>
      <div className={styles.inner}>
        {isDemo && <DemoBar />}
        {session ? (
          <Navbar />
        ) : (
          ready && (
            <header className={styles.visitor}>
              <Link to="/">
                <Brand />
              </Link>
            </header>
          )
        )}
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  )
}
