import { useEffect, useState } from 'react'
import { getHealth } from '../api/health'
import { Logo } from '../components/Logo'
import styles from './StatusPage.module.css'

// A temporary page that shows the frontend and backend can talk to each other.
export function StatusPage() {
  const [message, setMessage] = useState('Checking the server…')

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal)
      .then((health) => setMessage(health.message))
      .catch(() => {
        if (!controller.signal.aborted) setMessage('The server is not answering. Is the backend running?')
      })
    return () => controller.abort()
  }, [])

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <Logo />
        <h1 className={styles.title}>Jawab Aya?</h1>
        <p role="status">{message}</p>
      </section>
    </main>
  )
}
