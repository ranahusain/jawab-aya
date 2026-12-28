import type { ReactNode } from 'react'
import { Card } from './Card'
import styles from './MessageCard.module.css'

// Takes the place of a list that is empty or didn't load.
export function MessageCard({ children }: { children: ReactNode }) {
  return <Card className={styles.message}>{children}</Card>
}
