import { type ReactNode, useState } from 'react'
import { useSearchParams } from 'react-router'
import { type AdminPageData, useAdminPage } from '../../api/admin'
import { ApiError } from '../../api/client'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { MessageCard } from '../../components/ui/MessageCard'
import { PageHeader } from '../../components/ui/PageHeader'
import { Toast } from '../../components/ui/Toast'
import { useToast } from '../../lib/useToast'
import { NotFoundPage } from '../NotFoundPage'
import { ActionList } from './ActionList'
import styles from './AdminPage.module.css'
import { Duplicates } from './Duplicates'
import { NewCompanies } from './NewCompanies'
import { Records } from './Records'
import { Reports } from './Reports'

const tabs = { new: 'New companies', duplicates: 'Duplicates', reports: 'Reports', records: 'Records' }
type Tab = keyof typeof tabs

export type SectionProps = {
  data: AdminPageData
  // Opens a pop-up. It closes by itself when the change is saved.
  ask: (dialog: (props: { onClose: () => void; onDone: (message: string) => void }) => ReactNode) => void
  onMessage: (message: string) => void
}

export function AdminPage() {
  const { data, error, isPending, refetch } = useAdminPage()
  const [params, setParams] = useSearchParams()
  const [toast, setToast] = useToast()
  const [dialog, setDialog] = useState<ReactNode>(null)

  // A student who finds this address sees the same page as for a wrong one.
  if (error instanceof ApiError && error.status === 403) return <NotFoundPage />

  const chosen = params.get('tab') ?? ''
  const tab: Tab = Object.hasOwn(tabs, chosen) ? (chosen as Tab) : 'new'
  const counts: Record<Tab, number> = {
    new: data?.pending.length ?? 0,
    duplicates: data?.duplicates.length ?? 0,
    reports: data?.reports.length ?? 0,
    records: data?.records.length ?? 0,
  }

  const onMessage = (message: string) => setToast({ message })
  const ask: SectionProps['ask'] = (make) =>
    setDialog(
      make({
        onClose: () => setDialog(null),
        onDone: (message) => {
          setDialog(null)
          onMessage(message)
        },
      }),
    )

  return (
    <>
      <PageHeader
        title="Keep companies tidy"
        subtitle="Student names, emails, notes and applications are never shown here."
      />

      {data ? (
        <>
          <nav aria-label="Admin" className={styles.tabs}>
            {Object.entries(tabs).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-current={key === tab ? 'page' : undefined}
                onClick={() => setParams({ tab: key }, { replace: true, preventScrollReset: true })}
              >
                {label} <span>{counts[key as Tab]}</span>
              </button>
            ))}
          </nav>

          {tab === 'records' ? (
            <Records data={data} ask={ask} onMessage={onMessage} />
          ) : counts[tab] === 0 ? (
            <MessageCard>
              <Icon name="check" size={56} />
              <h2>Nothing to review</h2>
              <p>New companies and reports will show up here.</p>
            </MessageCard>
          ) : tab === 'new' ? (
            <NewCompanies data={data} ask={ask} onMessage={onMessage} />
          ) : tab === 'duplicates' ? (
            <Duplicates data={data} ask={ask} onMessage={onMessage} />
          ) : (
            <Reports data={data} ask={ask} onMessage={onMessage} />
          )}

          <Card>
            <h2 className={styles.heading}>
              <Icon name="clock" size={22} />
              Recent admin actions
            </h2>
            <ActionList actions={data.actions} />
          </Card>
        </>
      ) : isPending ? (
        <p role="status" className={styles.loading}>
          Loading…
        </p>
      ) : (
        <MessageCard>
          <h2>We can’t load this page</h2>
          <p>Check your internet connection.</p>
          <Button fullWidth onClick={() => void refetch()}>
            Try again
          </Button>
        </MessageCard>
      )}

      {dialog}
      {toast && <Toast {...toast} />}
    </>
  )
}
