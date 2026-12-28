import { Spinner } from '../components/ui/Spinner'
import styles from './MessagePage.module.css'

export function LoadingPage() {
  return (
    <main className={styles.page}>
      <p role="status" className={styles.loading}>
        <Spinner size={28} />
        Loading…
      </p>
    </main>
  )
}
