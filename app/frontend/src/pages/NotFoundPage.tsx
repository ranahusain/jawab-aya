import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import styles from './NotFoundPage.module.css'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" />
      <Card className={styles.card}>
        <p>This address doesn’t exist.</p>
        <LinkButton to="/home">Go to Home</LinkButton>
      </Card>
    </>
  )
}
