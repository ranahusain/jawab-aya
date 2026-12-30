import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { forgetAccountDeleted, wasAccountDeleted } from '../../auth/accountDeleted'
import { useSession } from '../../auth/SessionProvider'
import { ScoreRulesDialog } from '../../components/company/ScoreRulesDialog'
import { Brand } from '../../components/ui/Brand'
import { Bubbles } from '../../components/ui/Bubbles'
import { Icon, type IconName } from '../../components/ui/Icon'
import { StatusPill } from '../../components/ui/StatusPill'
import type { Status } from '../../lib/status'
import { GoogleButton } from './GoogleButton'
import styles from './WelcomePage.module.css'

const examples: { role: string; details: string; status: Status }[] = [
  { role: 'Junior developer', details: 'Company B, applied 5 Dec', status: 'applied' },
  { role: 'React intern', details: 'Company A, applied 3 Dec', status: 'interview' },
  { role: 'QA intern', details: 'Company C, applied 10 Dec', status: 'rejected' },
]

const features: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'plus',
    title: 'Save an application in seconds',
    text: 'Just the company, role and date. Add more details later if you want.',
  },
  {
    icon: 'hourglass',
    title: 'Know when to follow up',
    text: 'After 14 quiet days we ask “Jawab aya?” and give you a message to copy.',
  },
  {
    icon: 'lock',
    title: 'Your list stays private',
    text: 'Others see only company totals, and never your name.',
  },
]

export function WelcomePage() {
  const { session } = useSession()
  const [rulesOpen, setRulesOpen] = useState(false)
  const [isDeleted] = useState(wasAccountDeleted)
  // Only once, so it is gone after a refresh.
  useEffect(forgetAccountDeleted, [])

  // Home sends new people on to setup.
  if (session) return <Navigate to="/home" replace />

  const rulesButton = (
    <button type="button" className={styles.textButton} onClick={() => setRulesOpen(true)}>
      How scores work
    </button>
  )

  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <div aria-hidden="true" className={styles.shapes}>
          <span className={styles.yellow} />
          <span className={styles.grey} />
          <span className={styles.light} />
        </div>
        <div className={styles.inner}>
          <header className={styles.header}>
            <Brand />
            {rulesButton}
          </header>
          {isDeleted && (
            <p role="status" className={styles.notice}>
              Your account and your applications are deleted.
            </p>
          )}
          <main className={styles.main}>
            <div className={styles.intro}>
              <h1 className={styles.title}>Remember every job you applied for. See who actually replies.</h1>
              <p className={styles.lead}>A private job tracker for students and graduates in Pakistan.</p>
              <GoogleButton />
              {/* A full page load, which starts the demo. */}
              <a href="/demo" className={styles.demo}>
                Try the demo first
              </a>
            </div>
            <div className={styles.examples}>
              <article className={styles.list}>
                <div className={styles.cardTop}>
                  <h2>My applications</h2>
                  <span className={styles.badge}>Example</span>
                </div>
                <ul>
                  {examples.map((example) => (
                    <li key={example.role} className={styles.row}>
                      <div>
                        <strong>{example.role}</strong>
                        <p>{example.details}</p>
                      </div>
                      <StatusPill status={example.status} small />
                    </li>
                  ))}
                </ul>
              </article>
              <article className={styles.score}>
                <div className={styles.cardTop}>
                  <p>Example Company</p>
                  <span className={styles.badge}>Example</span>
                </div>
                <h2>4 of 10 students got a reply</h2>
                <Bubbles total={10} filled={4} className={styles.bubbles} />
                <p className={styles.wait}>
                  <Icon name="hourglass" />
                  Replies usually took about 12 days
                </p>
              </article>
            </div>
          </main>
        </div>
      </div>

      <section aria-label="What it does" className={styles.features}>
        <ul>
          {features.map((feature) => (
            <li key={feature.title}>
              <Icon name={feature.icon} size={34} />
              <div>
                <h2>{feature.title}</h2>
                <p>{feature.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <footer className={styles.footer}>
        <div>
          <Brand size="small" />
          <Link to="/privacy" className={styles.footerLink}>
            Privacy
          </Link>
          {rulesButton}
        </div>
      </footer>

      <ScoreRulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  )
}
