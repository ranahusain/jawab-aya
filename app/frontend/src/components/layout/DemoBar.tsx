import styles from './DemoBar.module.css'

// Shown above every demo page, so nobody takes the sample data for their own.
export function DemoBar() {
  return (
    <aside aria-label="About this demo" className={styles.bar}>
      <p>
        <strong>Demo.</strong> Made-up companies, your changes aren’t saved.
      </p>
      {/* A full page load, which leaves the demo. */}
      <a href="/">Start my own list</a>
    </aside>
  )
}
