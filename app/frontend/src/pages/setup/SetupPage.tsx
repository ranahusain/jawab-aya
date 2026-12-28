import { type FormEvent, useState } from 'react'
import { Navigate } from 'react-router'
import { ApiError } from '../../api/client'
import { useMe, useSaveConsent } from '../../api/me'
import { useSession } from '../../auth/SessionProvider'
import { Alert } from '../../components/ui/Alert'
import { Brand } from '../../components/ui/Brand'
import { Bubbles } from '../../components/ui/Bubbles'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/Field'
import { Icon, type IconName } from '../../components/ui/Icon'
import { getNameProblem, maxNameLength } from '../../lib/name'
import styles from './SetupPage.module.css'

// The first page after the first sign-in. Nothing is saved without the tick.
export function SetupPage() {
  const { session } = useSession()
  const me = useMe()
  const save = useSaveConsent()

  const googleName = getGoogleName(session?.user.user_metadata)
  const [name, setName] = useState(googleName)
  const [nameError, setNameError] = useState<string>()
  const [understood, setUnderstood] = useState(false)
  const [nextPage, setNextPage] = useState('/home')

  // People who have finished setup never see this page again.
  if (me.data?.profile) return <Navigate to={nextPage} replace />

  const locked = !understood || save.isPending

  function submit(goTo: string) {
    if (locked) return
    const nameProblem = getNameProblem(name)
    if (nameProblem) {
      setNameError(nameProblem)
      document.getElementById('display-name')?.focus()
      return
    }
    setNextPage(goTo)
    save.mutate({ displayName: name.trim(), understood })
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit('/applications/new')
  }

  // The backend explains what is wrong with a value. Other problems get a general message.
  const problem =
    save.error instanceof ApiError && save.error.status === 400
      ? save.error.message
      : 'That didn’t work. Please try again.'

  return (
    <div className={styles.page}>
      <div aria-hidden="true" className={styles.shapes}>
        <span className={styles.light} />
        <span className={styles.grey} />
        <span className={styles.yellow} />
      </div>
      <div className={styles.inner}>
        <header className={styles.header}>
          <Brand />
        </header>
        <main>
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.columns}>
              <div className={styles.intro}>
                <h1>Before you start</h1>
                <p>See what stays private and what helps other students.</p>
              </div>
              <TextField
                id="display-name"
                label="Display name"
                autoComplete="nickname"
                maxLength={maxNameLength}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setNameError(undefined)
                }}
                hint={googleName ? 'Filled in from Google. You can change it.' : undefined}
                error={nameError}
                required
              />
            </div>

            <div className={styles.columns}>
              <DataCard
                icon="lock"
                title="Only you can see"
                items={['Your list of applications', 'Roles you applied for', 'Notes and contacts', 'CV labels']}
                note="No other student or company can see these."
              />
              <DataCard
                tone="yellow"
                icon="chart"
                title="Shared as totals, without your name"
                items={['Company', 'Dates', 'Reply status', 'Pay']}
                note="For example: “4 of 10 students got a reply”."
              />
            </div>

            <Card className={styles.rule}>
              <Bubbles total={5} filled={5} className={styles.bubbles} />
              <p>A company’s score appears only after 5 different students have reported.</p>
            </Card>

            {save.isError && <Alert>{problem}</Alert>}

            <Card className={styles.finish}>
              <div>
                <label className={styles.consent}>
                  <span className={styles.box}>
                    <input
                      type="checkbox"
                      required
                      checked={understood}
                      onChange={(event) => setUnderstood(event.target.checked)}
                    />
                    <Icon name="check" size={22} />
                  </span>
                  I understand how my data is used
                </label>
                {!understood && <p className={styles.hint}>Tick the box to continue.</p>}
                {/* A new tab, so the name they typed is not lost. */}
                <a href="/privacy" target="_blank" rel="noopener" className={styles.policy}>
                  Read the full privacy policy
                </a>
              </div>
              <div className={styles.buttons}>
                <Button type="submit" size="large" disabled={locked} className={styles.main}>
                  {save.isPending ? 'Saving…' : 'Add my first application'}
                </Button>
                <Button variant="link" disabled={locked} onClick={() => submit('/home')}>
                  Skip for now
                </Button>
              </div>
            </Card>
          </form>
        </main>
      </div>
    </div>
  )
}

function DataCard(props: {
  tone?: 'glass' | 'yellow'
  icon: IconName
  title: string
  items: string[]
  note: string
}) {
  return (
    <Card tone={props.tone} className={styles.data}>
      <h2>
        <Icon name={props.icon} size={28} />
        {props.title}
      </h2>
      <ul>
        {props.items.map((item) => (
          <li key={item}>
            <Icon name="check" />
            {item}
          </li>
        ))}
      </ul>
      <p>{props.note}</p>
    </Card>
  )
}

function getGoogleName(details: Record<string, unknown> | undefined) {
  const name = details?.full_name ?? details?.name
  return typeof name === 'string' ? name.trim().slice(0, maxNameLength) : ''
}
