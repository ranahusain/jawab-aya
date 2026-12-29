import { useState } from 'react'
import { Outlet } from 'react-router'
import { type Question, useHome } from '../../api/home'
import { useMe } from '../../api/me'
import { FollowUpDialog } from '../../components/application/FollowUpDialog'
import { InterviewCard } from '../../components/application/InterviewCard'
import { StatusDialog } from '../../components/application/StatusDialog'
import { FeedbackCard } from '../../components/feedback/FeedbackCard'
import { Button, LinkButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Logo } from '../../components/ui/Logo'
import { MessageCard } from '../../components/ui/MessageCard'
import { PageHeader } from '../../components/ui/PageHeader'
import { Toast } from '../../components/ui/Toast'
import { today, weekdayAndDate } from '../../lib/dates'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useStatusChange } from '../../lib/useStatusChange'
import styles from './HomePage.module.css'
import { QuestionCard } from './QuestionCard'
import { Latest, SourceChart, Totals } from './sections'

export function HomePage() {
  const name = useMe().data?.profile?.displayName
  const home = useHome()
  const { save, change, toast, showToast } = useStatusChange()
  // Kept here, so an open pop-up stays the same when Home loads again.
  const [asked, setAsked] = useState<Question>()
  const [open, setOpen] = useState<'reply' | 'message'>()

  // The name and a long button don't fit beside each other on a phone.
  const isWide = useMediaQuery('(min-width: 768px)')
  const isEmpty = home.data?.totals.sent === 0

  function ask(question: Question, dialog: 'reply' | 'message') {
    setAsked(question)
    setOpen(dialog)
  }

  return (
    <>
      <PageHeader title={name ? `Hi ${name}` : 'Home'} subtitle={weekdayAndDate(today())}>
        {home.data && !isEmpty && (
          <LinkButton to="/home/add" preventScrollReset icon="plus" aria-label="Add application">
            {isWide ? 'Add application' : 'Add'}
          </LinkButton>
        )}
      </PageHeader>

      {home.isPending && <Loading />}

      {home.isError && !home.data && (
        <MessageCard>
          <h2>We can’t load your applications</h2>
          <p>Check your internet connection.</p>
          <Button fullWidth onClick={() => void home.refetch()}>
            Try again
          </Button>
        </MessageCard>
      )}

      {isEmpty && (
        <MessageCard>
          <Logo size={84} />
          <h2>No applications yet</h2>
          <p>Add a job you applied for and we’ll remind you to follow up.</p>
          <LinkButton to="/home/add" preventScrollReset icon="plus" fullWidth>
            Add your first application
          </LinkButton>
        </MessageCard>
      )}

      {home.data && !isEmpty && (
        <>
          {(home.data.nextInterview || home.data.question) && (
            <div className={styles.columns}>
              {home.data.nextInterview && (
                <InterviewCard
                  id={home.data.nextInterview.id}
                  interviewAt={home.data.nextInterview.interviewAt}
                  label="Next interview"
                  onProblem={(message) => showToast({ message })}
                >
                  {home.data.nextInterview.companyName}, {home.data.nextInterview.role}
                </InterviewCard>
              )}
              {home.data.question && (
                <QuestionCard
                  question={home.data.question}
                  count={home.data.questionCount}
                  isRefreshing={home.isFetching}
                  onOpen={ask}
                  onNoReply={(question) => change(question, { status: 'no_reply' })}
                  onMessage={(message) => showToast({ message })}
                />
              )}
            </div>
          )}
          <Totals totals={home.data.totals} />
          <div className={styles.columns}>
            <SourceChart sources={home.data.sources} />
            <Latest applications={home.data.latest} />
          </div>
        </>
      )}

      {!home.isPending && <FeedbackCard />}

      {asked && (
        <>
          <StatusDialog
            open={open === 'reply'}
            application={asked}
            onClose={() => setOpen(undefined)}
            onSave={(update) => save(asked, update)}
          />
          <FollowUpDialog
            open={open === 'message'}
            application={asked}
            onClose={() => setOpen(undefined)}
          />
        </>
      )}
      {toast && <Toast {...toast} />}
      <Outlet />
    </>
  )
}

// Grey shapes in the place of the cards.
function Loading() {
  return (
    <>
      <p role="status" className={styles.loadingText}>
        Loading your applications…
      </p>
      <div aria-hidden="true" className={styles.columns}>
        {[1, 2].map((number) => (
          <Card key={number} className={styles.placeholder}>
            <span />
            <span />
            <span />
          </Card>
        ))}
      </div>
    </>
  )
}
