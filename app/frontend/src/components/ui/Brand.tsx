import { classNames } from '../../lib/classNames'
import styles from './Brand.module.css'
import { Logo } from './Logo'

// The logo with the name beside it.
export function Brand({ size = 'normal' }: { size?: 'normal' | 'small' }) {
  return (
    <span className={classNames(styles.brand, size === 'small' && styles.small)}>
      <Logo size={40} />
      Jawab Aya?
    </span>
  )
}
