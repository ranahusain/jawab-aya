import type { ReactNode } from 'react'
import type { CompanyPage, Score } from '../../api/companies'
import { ReplyBar } from '../../components/company/ReplyBar'
import { Bubbles } from '../../components/ui/Bubbles'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon, type IconName } from '../../components/ui/Icon'
import { fullDate } from '../../lib/dates'
import { countOf, studentsNeeded, waitText } from '../../lib/scores'
import styles from './scoreCards.module.css'

// More bubbles than this get too small, so a bar takes their place.
const maxBubbles = 15

type Props = { company: CompanyPage; onInvite: () => void }

// The main part of the page: the score, or why there is none.
export function ReplyScore({ company: { score, refreshedOn }, onInvite }: Props) {
  if (score.state === 'paused') {
    return (
      <Card aria-label="Reply score, paused" className={styles.closed}>
        <Icon name="hourglass" size={46} />
        <h2>We’re checking this score</h2>
        <p>We saw unusual reports, so we paused the score. It will come back when we finish.</p>
        <p className={styles.strong}>Your own applications don’t change.</p>
      </Card>
    )
  }

  if (score.state === 'unlisted') {
    return (
      <Card aria-label="Reply score, not listed yet" className={styles.closed}>
        <Icon name="hourglass" size={46} />
        <h2>We’re checking this company</h2>
        <p>Only you can see it for now. Other students see it, and it can get a score, after we check the name.</p>
      </Card>
    )
  }

  if (score.state === 'rejected') {
    return (
      <Card aria-label="Reply score, not listed" className={styles.closed}>
        <Icon name="lock" size={46} />
        <h2>This company isn’t listed</h2>
        <p>We couldn’t confirm it, so only you can see it and it has no score. Your applications don’t change.</p>
      </Card>
    )
  }

  const { students, replied } = score
  if (score.state === 'locked' || students === null || replied === null) {
    const soFar = students ?? 0
    return (
      <Card aria-label="Reply score, locked" className={styles.closed}>
        <Icon name="lock" size={46} />
        <h2>{countOf(studentsNeeded - soFar, 'more student')} needed to unlock this score</h2>
        <div className={styles.progress}>
          <Bubbles total={studentsNeeded} filled={soFar} />
          <p className={styles.strong}>
            {soFar} of {studentsNeeded} students so far
          </p>
        </div>
        <p>We wait for {studentsNeeded} students so nobody can work out one person’s result.</p>
        <Button icon="invite" onClick={onInvite}>
          Invite a classmate
        </Button>
      </Card>
    )
  }

  const quiet = students - replied
  return (
    <Card tone="yellow" aria-label="Reply score" className={styles.open}>
      <h2>
        {replied} of {students} <span>students got a reply</span>
      </h2>
      {students <= maxBubbles ? (
        <Bubbles total={students} filled={replied} className={styles.bubbles} />
      ) : (
        <div className={styles.bar}>
          <ReplyBar part={replied} total={students} />
        </div>
      )}
      <p>
        {quiet > 0 &&
          `${replied === 0 ? 'They' : quiet === 1 ? 'The other one' : `The other ${quiet}`} heard nothing for 30 days or more. `}
        A rejection counts as a reply.
      </p>
      <p className={styles.small}>
        Based on {students} students.{refreshedOn && ` Updated ${fullDate(refreshedOn)}.`}
      </p>
    </Card>
  )
}

function Fact(props: { icon: IconName; title: string; text: string; children: ReactNode }) {
  return (
    <Card className={styles.fact}>
      <h2>
        <Icon name={props.icon} size={21} />
        {props.title}
      </h2>
      <p className={styles.factText}>{props.text}</p>
      {props.children}
    </Card>
  )
}

export function WaitingTime({ score: { medianDays } }: { score: Score }) {
  if (medianDays === null) return null
  return (
    <Fact
      icon="hourglass"
      title="Waiting time"
      text={medianDays === 0 ? 'Replies usually came the same day' : `Replies usually took ${waitText(medianDays)}`}
    >
      <p>Counted from the day they applied.</p>
    </Fact>
  )
}

export function Internships({ score: { internshipsPaid, internshipsTotal } }: { score: Score }) {
  if (internshipsPaid === null || internshipsTotal === null) return null
  return (
    <Fact icon="money" title="Internships" text={`${internshipsPaid} of ${internshipsTotal} students said paid`}>
      <ReplyBar part={internshipsPaid} total={internshipsTotal} />
    </Fact>
  )
}
