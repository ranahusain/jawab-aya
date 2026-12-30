import type { AdminAction } from '../../api/admin'
import { shortDate } from '../../lib/dates'
import styles from './AdminPage.module.css'

export function ActionList({ actions }: { actions: AdminAction[] }) {
  if (actions.length === 0) return <p className={styles.quiet}>Nothing yet.</p>
  return (
    <ul className={styles.actionList}>
      {actions.map((action) => (
        <li key={action.id}>
          <span>{shortDate(action.doneOn)}</span>
          <span>{describe(action)}</span>
        </li>
      ))}
    </ul>
  )
}

function describe({ action, companyName, otherName }: AdminAction) {
  const name = companyName ?? 'a company'
  const start: Record<string, string> = {
    approved: 'Approved',
    rejected: 'Rejected',
    edited: 'Edited',
    added: 'Added',
    checked: 'Marked as checked:',
    record_added: 'Added a record for',
    record_deleted: 'Deleted a record for',
  }
  if (action === 'merged') return <><strong>Merged</strong> {otherName} into {name}</>
  if (action === 'not_duplicate') return <><strong>Not a duplicate:</strong> {name} and {otherName}</>
  if (action === 'paused') return <><strong>Paused</strong> {name}’s score</>
  if (action === 'resumed') return <><strong>Turned on</strong> {name}’s score</>
  if (action === 'refreshed') return <strong>Updated all scores</strong>
  if (action === 'score_updated') return <>{name} score updated</>
  return <><strong>{start[action] ?? action}</strong> {name}</>
}
