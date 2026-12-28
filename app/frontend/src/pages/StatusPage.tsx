import { useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { getHealth } from '../api/health'
import { Logo } from '../components/ui/Logo'
import styles from './StatusPage.module.css'

// A temporary page that shows the frontend and backend can talk to each other.
export function StatusPage() {
  const [message, setMessage] = useState('Checking the server…')

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal)
      .then((health) => setMessage(health.message))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const supabaseDown = error instanceof ApiError && error.status === 503
        setMessage(
          supabaseDown
            ? 'The backend is running, but it can’t reach Supabase.'
            : 'The server is not answering. Is the backend running?',
        )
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
