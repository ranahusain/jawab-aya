import type { ReactNode } from 'react'
import styles from './PageHeader.module.css'

type Props = { title: string; subtitle?: string; children?: ReactNode }

// The page title, with an optional button beside it.
export function PageHeader({ title, subtitle, children }: Props) {
  return (
    <header className={styles.header}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}
