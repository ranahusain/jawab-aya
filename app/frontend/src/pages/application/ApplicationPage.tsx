import { useParams } from 'react-router'
import { useApplication } from '../../api/applications'
import { ApiError } from '../../api/client'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusPill } from '../../components/ui/StatusPill'
import { shortDate } from '../../lib/dates'
import { NotFoundPage } from '../NotFoundPage'
import styles from '../NotFoundPage.module.css'

// Shows what was saved. The full page is built in its own step.
export function ApplicationPage() {
  const { id = '' } = useParams()
  const { data: application, error, isPending, refetch } = useApplication(id)

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (isPending) return <p role="status">Loading…</p>
  if (!application) {
    return (
      <Card className={styles.card}>
        <p>We can’t load this application. Check your internet connection.</p>
        <Button onClick={() => void refetch()}>Try again</Button>
      </Card>
    )
  }

  return (
    <>
      <PageHeader title={application.role} subtitle={application.companyName}>
        <StatusPill status={application.status} />
      </PageHeader>
      <Card>
        <p>Applied {shortDate(application.dateApplied)}. The rest of this page is being built.</p>
      </Card>
    </>
  )
}
