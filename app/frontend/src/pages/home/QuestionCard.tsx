import { useState } from 'react'
import { type Question, useNotYet } from '../../api/home'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { daysSince, longDate } from '../../lib/dates'
import { getStatusProblem } from '../../lib/useStatusChange'
import styles from './QuestionCard.module.css'

// After this many quiet days, an application counts as "No reply".
const noReplyDays = 30

type Props = {
  question: Question
  // How many applications we want to ask about.
  count: number
  isRefreshing: boolean
  onOpen: (question: Question, dialog: 'reply' | 'message') => void
  onNoReply: (question: Question) => void
  onMessage: (message: string) => void
}

export function QuestionCard({ question, count, isRefreshing, onOpen, onNoReply, onMessage }: Props) {
  const { id, companyName, role, dateApplied } = question
  const notYet = useNotYet()
  const [answered, setAnswered] = useState<string>()
  const days = daysSince(dateApplied)
  const isLate = days >= noReplyDays

  function answerNotYet() {
    setAnswered(id)
    if (isLate) {
      onNoReply(question)
      return
    }
    notYet.mutate(id, {
      onSuccess: ({ askAgainOn }) => onMessage(`We’ll ask about ${companyName} again on ${longDate(askAgainOn)}`),
      onError: (error) => onMessage(getStatusProblem(error)),
    })
  }

  return (
    <Card tone="yellow" className={styles.card} aria-label="Waiting for a reply">
      <div>
        <h2>Jawab aya?</h2>
        <p>
          {companyName}, {role}
        </p>
        <p className={styles.days}>
          <Icon name="hourglass" />
          {days} days with no update
        </p>
        {isLate && (
          <p>After {noReplyDays} days, “Not yet” changes the status to No reply.</p>
        )}
      </div>
      <div className={styles.buttons}>
        <Button variant="dark" onClick={() => onOpen(question, 'reply')}>
          Yes, they replied
        </Button>
        <Button
          variant="outline"
          // Until the next question is here, so a second tap can't answer it.
          disabled={notYet.isPending || (isRefreshing && answered === id)}
          onClick={answerNotYet}
        >
          Not yet
        </Button>
        <Button variant="outline" icon="copy" onClick={() => onOpen(question, 'message')}>
          Copy follow-up message
        </Button>
      </div>
      {count > 1 && <p className={styles.more}>{count - 1} more to check after this one</p>}
    </Card>
  )
}
