import styles from './ReplyBar.module.css'

// The dark part is the students who got a reply. The number is always written
// beside it, so it is only a picture.
export function ReplyBar({ part, total }: { part: number; total: number }) {
  return (
    <span aria-hidden="true" className={styles.bar}>
      <span style={{ width: `${(100 * part) / total}%` }} />
    </span>
  )
}
