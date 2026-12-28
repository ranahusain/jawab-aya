import type { ListedApplication } from '../../api/applications'
import type { IconName } from '../../components/ui/Icon'
import { dateOf, daysSince, shortDate } from '../../lib/dates'
import { statusLabels } from '../../lib/status'

// The waiting time, or what happened last. Nothing for a finished application.
export function getProgress(application: ListedApplication): { icon: IconName; text: string } | null {
  const { status, statusOn, interviewAt, dateApplied } = application
  switch (status) {
    case 'applied':
    case 'no_reply': {
      const days = daysSince(dateApplied)
      return { icon: 'hourglass', text: days === 0 ? 'Today' : days === 1 ? '1 day' : `${days} days` }
    }
    case 'interview':
      return interviewAt ? { icon: 'calendar', text: `Interview ${shortDate(dateOf(interviewAt))}` } : null
    case 'replied':
    case 'offer':
      return { icon: 'check', text: `${statusLabels[status]} ${shortDate(statusOn)}` }
    default:
      return null
  }
}
