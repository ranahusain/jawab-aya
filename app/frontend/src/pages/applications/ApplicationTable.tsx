import { Link, useLocation } from 'react-router'
import { Icon } from '../../components/ui/Icon'
import { shortDate } from '../../lib/dates'
import { sourceLabels } from '../../lib/sources'
import type { ListProps } from './ApplicationsPage'
import styles from './ApplicationTable.module.css'
import { getProgress } from './progress'
import { StatusButton } from './StatusButton'

// The list on the web.
export function ApplicationTable({ applications, onStatusChange }: ListProps) {
  // Lets the application page go back to the same filters.
  const { search } = useLocation()
  return (
    <div className={styles.box}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Company</th>
            <th scope="col">Role</th>
            <th scope="col">Applied on</th>
            <th scope="col">Source</th>
            <th scope="col">Status</th>
            <th scope="col">Waiting time</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((application) => {
            const { id, role, companyName, dateApplied, source } = application
            const progress = getProgress(application)
            return (
              <tr key={id}>
                <td>
                  <Link to={`/applications/${id}`} state={{ listSearch: search }} className={styles.link}>
                    {companyName}
                  </Link>
                </td>
                <td className={styles.role}>{role}</td>
                <td className={styles.date}>{shortDate(dateApplied)}</td>
                <td>{source ? sourceLabels[source] : <Nothing label="Not filled in" />}</td>
                <td>
                  <StatusButton
                    application={application}
                    asMenu
                    onChange={(next) => onStatusChange(application, next)}
                  />
                </td>
                <td>
                  {progress ? (
                    <span className={styles.progress}>
                      <Icon name={progress.icon} size={18} />
                      {progress.text}
                    </span>
                  ) : (
                    <Nothing label="Not waiting" />
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Nothing({ label }: { label: string }) {
  return (
    <span role="img" aria-label={label}>
      –
    </span>
  )
}
