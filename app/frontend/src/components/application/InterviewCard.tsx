import type { ReactNode } from 'react'
import { useCalendarFile } from '../../api/applications'
import { interviewParts, shortDate } from '../../lib/dates'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import styles from './InterviewCard.module.css'

type Props = {
  // The application.
  id: string
  interviewAt: string
  label: string
  // The line under the date.
  children: ReactNode
  onProblem: (message: string) => void
}

export function InterviewCard({ id, interviewAt, label, children, onProblem }: Props) {
  const calendar = useCalendarFile(id)
  const { date, weekday, shortWeekday, day, time } = interviewParts(interviewAt)
  return (
    <Card className={styles.card} aria-label={label}>
      <div className={styles.row}>
        <div aria-hidden="true" className={styles.date}>
          <span>{shortWeekday}</span>
          <span>{day}</span>
        </div>
        <div>
          <p className={styles.label}>{label}</p>
          <h2>
            {weekday} {shortDate(date)}, <span>{time}</span>
          </h2>
          <p>{children}</p>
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
