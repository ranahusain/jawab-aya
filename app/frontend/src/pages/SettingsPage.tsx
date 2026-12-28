import { signOut } from '../auth/supabase'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import styles from './NotFoundPage.module.css'

// The rest of this page is built in its own step.
export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <Card className={styles.card}>
        <p>This page is being built.</p>
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Card>
    </>
  )
}
