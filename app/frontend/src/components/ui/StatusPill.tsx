import { type Status, statusLabels } from '../../lib/status'
import styles from './StatusPill.module.css'

export function StatusPill({ status }: { status: Status }) {
  return <span className={`${styles.pill} ${styles[status]}`}>{statusLabels[status]}</span>
}
