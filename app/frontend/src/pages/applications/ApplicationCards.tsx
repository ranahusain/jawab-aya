import { Link, useLocation } from 'react-router'
import { Icon } from '../../components/ui/Icon'
import { shortDate } from '../../lib/dates'
import { sourceLabels } from '../../lib/sources'
import styles from './ApplicationCards.module.css'
import type { ListProps } from './ApplicationsPage'
import { getProgress } from './progress'
import { StatusButton } from './StatusButton'

// The list on a phone.
export function ApplicationCards({ applications, onStatusChange }: ListProps) {
  // Lets the application page go back to the same filters.
  const { search } = useLocation()
  return (
    <ul className={styles.list}>
      {applications.map((application) => {
        const { id, role, companyName, dateApplied, source, status } = application
        const progress = getProgress(application)
        // "Today" already says it all, and "No reply" is no longer waiting.
        const isWaiting = status === 'applied' && progress?.text !== 'Today'
        return (
          <li key={id} className={styles.card}>
            <div className={styles.top}>
              <Link to={`/applications/${id}`} state={{ listSearch: search }} className={styles.link}>
                <strong>{companyName}</strong>
                <span>{role}</span>
              </Link>
              <StatusButton application={application} onChange={(next) => onStatusChange(application, next)} />
            </div>
            <div className={styles.bottom}>
              <span className={styles.applied}>
                {shortDate(dateApplied)}
                {source && `, ${sourceLabels[source]}`}
              </span>
              {progress && (
                <span className={styles.progress}>
                  <Icon name={progress.icon} size={18} />
                  {progress.text}
                  {isWaiting && ' waiting'}
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
