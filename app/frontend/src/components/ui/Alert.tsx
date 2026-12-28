import type { ReactNode } from 'react'
import styles from './Alert.module.css'
import { Icon } from './Icon'

// Says that something went wrong. Screen readers read it out at once.
export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className={styles.alert}>
      <Icon name="alert" size={24} />
      <span>{children}</span>
    </p>
  )
}
