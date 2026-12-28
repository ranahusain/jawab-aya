import { classNames } from '../../lib/classNames'
import { type Status, statusLabels } from '../../lib/status'
import { Icon, type IconName } from './Icon'
import styles from './StatusPill.module.css'

type Props = { status: Status; small?: boolean; icon?: IconName }

export function StatusPill({ status, small = false, icon }: Props) {
  return (
    <span className={classNames(styles.pill, styles[status], small && styles.small, icon && styles.withIcon)}>
      {statusLabels[status]}
      {icon && <Icon name={icon} size={16} />}
    </span>
  )
}
