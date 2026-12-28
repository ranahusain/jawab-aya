import { type ReactNode, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { type Application, useApplication } from '../../api/applications'
import { ApiError } from '../../api/client'
import { FollowUpDialog } from '../../components/application/FollowUpDialog'
import { StatusDialog } from '../../components/application/StatusDialog'
import { Button, LinkButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Popover } from '../../components/ui/Popover'
import { StatusPill } from '../../components/ui/StatusPill'
import { Toast } from '../../components/ui/Toast'
import { fullDate } from '../../lib/dates'
import type { Source } from '../../lib/sources'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useStatusChange } from '../../lib/useStatusChange'
import { NotFoundPage } from '../NotFoundPage'
import { DeleteDialog } from './DeleteDialog'
import styles from './DetailsPage.module.css'
import { DetailsCard, JobDescription, Notes, Timeline } from './sections'
import { StatusSummary } from './StatusSummary'

// Continues the sentence "Applied 3 Dec 2026 …".
const sourceText: Record<Source, string> = {
  linkedin: ' on LinkedIn',
  rozee: ' on Rozee.pk',
  email: ' by email',
  company_website: ' on the company website',
  referral: ' through a referral',
  other: '',
}

export function DetailsPage() {
  const { id = '' } = useParams()
  // The filters of the list that the user came from.
  const [listSearch] = useState((useLocation().state as { listSearch?: string } | null)?.listSearch ?? '')
  const { data: application, error, isPending, refetch } = useApplication(id)

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />

  return (
    <>
      <Link to={{ pathname: '/applications', search: listSearch }} className={styles.back}>
        <Icon name="back" size={22} />
        My applications
      </Link>
      {application ? (
        // A new key, so nothing stays open from another application.
        <Details key={id} application={application} />
      ) : isPending ? (
        <p role="status" className={styles.loading}>
          Loading…
        </p>
      ) : (
        <Card className={styles.problem}>
          <h1>We can’t load this application</h1>
          <p>Check your internet connection.</p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </Card>
      )}
    </>
  )
}

type OpenDialog = 'status' | 'message' | 'delete'

function Details({ application }: { application: Application }) {
  const { companyName, role, status, dateApplied, source, interviewAt, timeline: events } = application
  const navigate = useNavigate()
  const isWide = useMediaQuery('(min-width: 768px)')
  const { save, toast, showToast } = useStatusChange()
  const [open, setOpen] = useState<OpenDialog>()
  const close = () => setOpen(undefined)

  const summary = (
    <StatusSummary
      application={application}
      onAddInterview={() => setOpen('status')}
      onProblem={(message) => showToast({ message })}
    />
  )
  const timeline = <Timeline events={events} />
  const description = <JobDescription text={application.jobDescription} />
  const details = <DetailsCard application={application} />
  const notes = <Notes text={application.notes} />

  return (
    <>
      <header className={styles.header}>
        <div>
          <div className={styles.name}>
            <h1>{companyName}</h1>
            <StatusPill status={status} />
          </div>
          <p className={styles.role}>{role}</p>
          <p>
            Applied {fullDate(dateApplied)}
            {source && sourceText[source]}
          </p>
        </div>
        <div className={styles.actions}>
          <Button className={styles.main} onClick={() => setOpen('status')}>
            Update status
          </Button>
          <LinkButton variant="outline" icon="edit" to="edit" preventScrollReset>
            Edit
          </LinkButton>
          <Popover
            label="More"
            width={280}
            height={118}
            button={(props) => (
              <Button {...props} icon="more" variant={props['aria-expanded'] ? 'dark' : 'outline'}>
                More
              </Button>
            )}
          >
            {(closeMenu) => {
              const choose = (dialog: OpenDialog) => {
                closeMenu()
                setOpen(dialog)
              }
              return (
                <>
                  <MenuButton onClick={() => choose('message')}>
                    <Icon name="copy" />
                    Copy follow-up message
                  </MenuButton>
                  <MenuButton isDanger onClick={() => choose('delete')}>
                    <Icon name="trash" />
                    Delete application
                  </MenuButton>
                </>
              )
            }}
          </Popover>
        </div>
      </header>

      {isWide ? (
        <div className={styles.columns}>
          <div>
            {summary}
            {description}
            {notes}
          </div>
          <div>
            {timeline}
            {details}
          </div>
        </div>
      ) : (
        <>
          {summary}
          {timeline}
          {description}
          {details}
          {notes}
        </>
      )}

      <StatusDialog
        open={open === 'status'}
        application={application}
        current={{ status, interviewAt, date: events.at(-1)?.date ?? dateApplied }}
        onClose={close}
        onSave={(update) => save(application, update)}
      />
      <FollowUpDialog open={open === 'message'} application={application} onClose={close} />
      <DeleteDialog
        open={open === 'delete'}
        application={application}
        onClose={close}
        onDeleted={() => void navigate('/applications', { replace: true })}
      />
      {toast && <Toast {...toast} />}
      <Outlet context={application} />
    </>
  )
}

function MenuButton(props: { onClick: () => void; isDanger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      className={styles.menuButton}
      data-danger={props.isDanger || undefined}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  )
}
