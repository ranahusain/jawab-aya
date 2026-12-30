import { type FormEvent, type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client'
import { useIsAdmin } from '../../api/admin'
import { useDownloadList, useMe, useSaveProfile } from '../../api/me'
import { useSession } from '../../auth/SessionProvider'
import { signOut } from '../../auth/supabase'
import { FeedbackCard } from '../../components/feedback/FeedbackCard'
import { Button, LinkButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ChoiceGroup } from '../../components/ui/ChoiceGroup'
import { TextField } from '../../components/ui/Field'
import { Icon, type IconName } from '../../components/ui/Icon'
import { PageHeader } from '../../components/ui/PageHeader'
import { Toast } from '../../components/ui/Toast'
import { classNames } from '../../lib/classNames'
import { getNameProblem, maxNameLength } from '../../lib/name'
import { useToast } from '../../lib/useToast'
import { DeleteAccountDialog } from './DeleteAccountDialog'
import styles from './SettingsPage.module.css'

type ShowMessage = { onMessage: (message: string) => void }

export function SettingsPage() {
  const [toast, setToast] = useToast()
  const onMessage = (message: string) => setToast({ message })
  const isAdmin = useIsAdmin().data === true

  return (
    <>
      <PageHeader title="Settings" />
      <div className={classNames(styles.cards, isAdmin && styles.withAdmin)}>
        <ProfileCard onMessage={onMessage} />
        {isAdmin && <AdminCard />}
        <RemindersCard onMessage={onMessage} />
        <PrivacyCard />
        <FeedbackCard />
        <DataCard onMessage={onMessage} />
        <AccountCard />
      </div>
      {toast && <Toast {...toast} />}
    </>
  )
}

function Section(props: { icon: IconName; title: string; className?: string; children: ReactNode }) {
  return (
    <Card className={classNames(styles.section, props.className)}>
      <h2>
        <Icon name={props.icon} size={22} />
        {props.title}
      </h2>
      {props.children}
    </Card>
  )
}

const failed = 'That didn’t work. Please try again.'

function ProfileCard({ onMessage }: ShowMessage) {
  const { session } = useSession()
  const savedName = useMe().data?.profile?.displayName ?? ''
  const save = useSaveProfile()
  const [name, setName] = useState(savedName)
  const [error, setError] = useState<string>()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const displayName = name.trim()
    const problem = getNameProblem(displayName)
    setError(problem)
    if (problem) {
      document.getElementById('display-name')?.focus()
      return
    }
    save.mutate(
      { displayName },
      {
        onSuccess: () => {
          setName(displayName)
          onMessage('Name saved')
        },
        onError: (cause) => {
          if (cause instanceof ApiError && cause.status === 400) setError(cause.message)
          else onMessage(failed)
        },
      },
    )
  }

  return (
    <Section icon="user" title="Profile">
      <form className={styles.name} onSubmit={handleSubmit} noValidate>
        <TextField
          id="display-name"
          label="Display name"
          autoComplete="nickname"
          maxLength={maxNameLength}
          value={name}
          error={error}
          onChange={(event) => {
            setName(event.target.value)
            setError(undefined)
          }}
        />
        <Button type="submit" variant="outline" disabled={save.isPending || name.trim() === savedName}>
          Save
        </Button>
      </form>
      {session?.user.email && (
        <p>
          <strong>Google email</strong>
          <span className={styles.email}>{session.user.email}</span>
          <span className={styles.hint}>You use this to sign in. Nobody else can see it.</span>
        </p>
      )}
    </Section>
  )
}

function RemindersCard({ onMessage }: ShowMessage) {
  const savedDays = useMe().data?.profile?.reminderDays ?? 14
  const save = useSaveProfile()
  // Shows the new choice at once, and the old one again if it can't be saved.
  const days = (save.isPending && save.variables.reminderDays) || savedDays

  return (
    <Section icon="hourglass" title="Reminders">
      <ChoiceGroup
        label="Ask me “Jawab aya?” when a company has been quiet for:"
        options={[7, 14, 21].map((value) => ({ value, label: `${value} days` }))}
        value={days}
        onChange={(reminderDays) =>
          save.mutate(
            { reminderDays },
            {
              onSuccess: () => onMessage(`We’ll ask after ${reminderDays} days`),
              onError: () => onMessage(failed),
            },
          )
        }
      />
      <p className={styles.hint}>You see the question on Home. We don’t send emails.</p>
    </Section>
  )
}

function AdminCard() {
  return (
    <Section icon="clipboard" title="Admin" className={styles.admin}>
      <p>
        Check new companies and reports, and add records.
        <span className={styles.hint}>Only admins see this card.</span>
      </p>
      <LinkButton variant="dark" to="/admin">
        Open Admin
      </LinkButton>
    </Section>
  )
}

function PrivacyCard() {
  return (
    <Section icon="shield" title="Privacy" className={styles.privacy}>
      <div className={styles.point}>
        <Icon name="lock" size={22} />
        <p>
          <strong>Only you can see</strong>
          Your list, roles, notes, contacts and CV labels.
        </p>
      </div>
      <div className={styles.point}>
        <Icon name="chart" size={22} />
        <p>
          <strong>Shared as totals, without your name</strong>
          Company, dates, reply status and pay.
        </p>
      </div>
      <Link to="/privacy" className={styles.link}>
        Read the full privacy policy
      </Link>
    </Section>
  )
}

function DataCard({ onMessage }: ShowMessage) {
  const list = useDownloadList()
  return (
    <Section icon="download" title="My data">
      <p>Get your whole list as a file you can open in Excel.</p>
      <Button
        variant="dark"
        icon="download"
        disabled={list.isPending}
        onClick={() =>
          list.mutate(undefined, {
            onSuccess: () => onMessage('Your list is downloaded'),
            onError: () => onMessage(failed),
          })
        }
      >
        Download my applications (CSV)
      </Button>
    </Section>
  )
}

function AccountCard() {
  const [isDeleting, setIsDeleting] = useState(false)
  return (
    <Section icon="settings" title="Account" className={styles.account}>
      <Button variant="outline" icon="signOut" onClick={() => void signOut()}>
        Sign out
      </Button>
      <div className={styles.delete}>
        <p>
          <strong>Delete my account</strong>
          This removes your account and every application for good.
        </p>
        <Button variant="dangerOutline" icon="trash" onClick={() => setIsDeleting(true)}>
          Delete my account
        </Button>
      </div>
      <DeleteAccountDialog open={isDeleting} onClose={() => setIsDeleting(false)} />
    </Section>
  )
}
