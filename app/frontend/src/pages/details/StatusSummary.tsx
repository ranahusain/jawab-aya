import { type Application, useCalendarFile } from '../../api/applications'
import { useMe } from '../../api/me'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { addDays, daysSince, fromToday, interviewParts, longDate, shortDate, today } from '../../lib/dates'
import styles from './StatusSummary.module.css'

type Props = {
  application: Application
  onAddInterview: () => void
  onProblem: (message: string) => void
}

// The first card: the interview, or how long the user has been waiting.
export function StatusSummary({ application, onAddInterview, onProblem }: Props) {
  const { id, status, interviewAt } = application
  const calendar = useCalendarFile(id)

  if (status === 'applied') return <Waiting application={application} />
  if (status !== 'interview') return null

  if (!interviewAt) {
    return (
      <Card className={styles.interview} aria-label="Interview">
        <div className={styles.row}>
          <Icon name="calendar" size={34} />
          <p>
            <strong>When is the interview?</strong>
            Add the date and time when you know them.
          </p>
        </div>
        <Button variant="outline" icon="plus" onClick={onAddInterview}>
          Add date and time
        </Button>
      </Card>
    )
  }

  const { date, weekday, shortWeekday, day, time } = interviewParts(interviewAt)
  return (
    <Card className={styles.interview} aria-label="Interview">
      <div className={styles.row}>
        <div aria-hidden="true" className={styles.date}>
          <span>{shortWeekday}</span>
          <span>{day}</span>
        </div>
        <div>
          <p className={styles.label}>Interview</p>
          <h2>
            {weekday} {shortDate(date)}, <span>{time}</span>
          </h2>
          <p>{fromToday(date)}</p>
        </div>
      </div>
      <Button
        variant="outline"
        icon="calendar"
        disabled={calendar.isPending}
        onClick={() =>
          calendar.mutate(undefined, {
            onError: () => onProblem('We couldn’t make the calendar file. Please try again.'),
          })
        }
      >
        Add to calendar
      </Button>
    </Card>
  )
}

function Waiting({ application: { dateApplied, askAgainOn } }: { application: Application }) {
  const reminderDays = useMe().data?.profile?.reminderDays ?? 14
  const days = daysSince(dateApplied)
  const askOn = askAgainOn ?? addDays(dateApplied, reminderDays)
  return (
    <Card className={styles.row}>
      <Icon name="hourglass" size={34} />
      <p>
        <strong>
          {days === 0 ? 'You applied today' : `Waiting for ${days === 1 ? '1 day' : `${days} days`}`}
        </strong>
        {askOn > today()
          ? `We’ll ask “Jawab aya?” on ${longDate(askOn)}.`
          : 'Jawab aya? If you heard back, update the status.'}
      </p>
    </Card>
  )
}
