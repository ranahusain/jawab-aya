import { signOut } from '../auth/supabase'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import styles from './MessagePage.module.css'

// Shown when the server can't be reached, so we don't know the user's profile.
export function ProblemPage({ onRetry }: { onRetry: () => void }) {
  return (
    <main className={styles.page}>
      <Card className={styles.card}>
        <h1 className={styles.title}>We can’t load your account</h1>
        <p>Check your internet connection and try again.</p>
        <div className={styles.buttons}>
          <Button onClick={onRetry}>Try again</Button>
          <Button variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </Card>
    </main>
  )
}
