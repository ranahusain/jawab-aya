import { classNames } from '../../lib/classNames'
import { type Status, statusLabels } from '../../lib/status'
import styles from './StatusPill.module.css'

export function StatusPill({ status, small = false }: { status: Status; small?: boolean }) {
  return (
    <span className={classNames(styles.pill, styles[status], small && styles.small)}>
      {statusLabels[status]}
    </span>
  )
}
