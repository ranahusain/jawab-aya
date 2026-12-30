import { Link } from 'react-router'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'
import styles from './AdminLayout.module.css'
import { PageFrame } from './PageFrame'

// The Admin page has its own bar, so it never looks like the normal app.
export function AdminLayout() {
  return (
    <PageFrame>
      <header className={styles.bar}>
        <span className={styles.brand}>
          <Brand size="small" />
          <span className={styles.badge}>Admin</span>
        </span>
        <Link to="/settings">
          <Icon name="back" size={22} />
          Back to app
        </Link>
      </header>
    </PageFrame>
  )
}
