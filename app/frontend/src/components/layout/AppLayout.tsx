import { Link } from 'react-router'
import { useSession } from '../../auth/SessionProvider'
import { isDemo } from '../../lib/isDemo'
import { Brand } from '../ui/Brand'
import styles from './AppLayout.module.css'
import { DemoBar } from './DemoBar'
import { Navbar } from './Navbar'
import { PageFrame } from './PageFrame'

// The menu around every page. Visitors have no menu, only a way back to the
// Welcome page.
export function AppLayout() {
  const { ready, session } = useSession()
  return (
    <PageFrame>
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
    </PageFrame>
  )
}
