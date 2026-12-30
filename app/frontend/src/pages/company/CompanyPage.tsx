import { type ReactNode, useState } from 'react'
import { Link, Outlet, useLocation, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { type CompanyPage as Company, useCompany } from '../../api/companies'
import { ScoreRulesDialog } from '../../components/company/ScoreRulesDialog'
import { Button, LinkButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { daysSince, shortDate } from '../../lib/dates'
import { countOf } from '../../lib/scores'
import { statusLabels } from '../../lib/status'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { NotFoundPage } from '../NotFoundPage'
import styles from './CompanyPage.module.css'
import { InviteDialog } from './InviteDialog'
import { ReportDialog } from './ReportDialog'
import { Internships, ReplyScore, WaitingTime } from './scoreCards'

export function CompanyPage() {
  const { id = '' } = useParams()
  // The filters of the list that the user came from.
  const [listSearch] = useState((useLocation().state as { listSearch?: string } | null)?.listSearch ?? '')
  const { data: company, error, isPending, refetch } = useCompany(id)

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />

  return (
    <>
      <Link to={{ pathname: '/companies', search: listSearch }} className={styles.back}>
        <Icon name="back" size={22} />
        Companies
      </Link>
      {company ? (
        <Details key={id} company={company} />
      ) : isPending ? (
        <p role="status" className={styles.loading}>
          Loading…
        </p>
      ) : (
        <Card className={styles.problem}>
          <h1>We can’t load this company</h1>
          <p>Check your internet connection.</p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </Card>
      )}
      <Outlet />
    </>
  )
}

function Details({ company }: { company: Company }) {
  const { id, name, city, website, score } = company
  const isWide = useMediaQuery('(min-width: 768px)')
  const [open, setOpen] = useState<'rules' | 'invite' | 'report'>()
  const close = () => setOpen(undefined)
  const isListed = score.state !== 'unlisted' && score.state !== 'rejected'

  const actions = (
    <div className={styles.actions}>
      <LinkButton
        to={`/companies/${id}/add`}
        state={{ company: { id, name } }}
        preventScrollReset
        icon="plus"
        // On a locked page the yellow button is "Invite a classmate".
        variant={score.state === 'locked' ? 'outline' : 'primary'}
      >
        Add application here
      </LinkButton>
      {website && (
        <a href={website} target="_blank" rel="noopener noreferrer" className={styles.website}>
          <Icon name="external" />
          Visit website
        </a>
      )}
    </div>
  )

  return (
    <>
      <header className={styles.header}>
        <div>
          <h1>{name}</h1>
          {city && <p>{city}</p>}
        </div>
        {isWide && actions}
      </header>

      <ReplyScore company={company} onInvite={() => setOpen('invite')} />
      {(score.medianDays !== null || score.internshipsTotal !== null || company.own) && (
        <div className={styles.columns}>
          <WaitingTime score={score} />
          <Internships score={score} />
          {company.own && <OwnApplication own={company.own} />}
        </div>
      )}
      {!isWide && actions}

      <div className={styles.foot}>
        <p>This shows reports from students, not every applicant.</p>
        <div className={styles.links}>
          <TextButton onClick={() => setOpen('rules')}>
            <Icon name="info" />
            <span>How scores work</span>
          </TextButton>
          {isListed && (
            <TextButton onClick={() => setOpen('report')}>
              <Icon name="flag" />
              <span>Report a problem</span>
            </TextButton>
          )}
        </div>
      </div>

      <ScoreRulesDialog open={open === 'rules'} onClose={close} />
      <InviteDialog open={open === 'invite'} onClose={close} />
      <ReportDialog company={company} open={open === 'report'} onClose={close} />
    </>
  )
}

function TextButton(props: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={styles.textButton} onClick={props.onClick}>
      {props.children}
    </button>
  )
}

function OwnApplication({ own }: { own: NonNullable<Company['own']> }) {
  return (
    <Card className={styles.own}>
      <p className={styles.private}>
        <Icon name="lock" size={18} />
        Only you can see this
      </p>
      <h2>You applied on {shortDate(own.dateApplied)}</h2>
      <p>
        {own.role},{' '}
        {own.status === 'applied'
          ? `waiting for ${countOf(daysSince(own.dateApplied), 'day')}`
          : statusLabels[own.status].toLowerCase()}
      </p>
      <Link to={`/applications/${own.id}`}>Open application</Link>
    </Card>
  )
}
