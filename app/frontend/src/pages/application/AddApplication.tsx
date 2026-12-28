import { useEffect, useRef, useState } from 'react'
import { useBeforeUnload, useBlocker, useLocation, useNavigate } from 'react-router'
import type { Application } from '../../api/applications'
import { useMe } from '../../api/me'
import { Button, LinkButton } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Icon } from '../../components/ui/Icon'
import { Logo } from '../../components/ui/Logo'
import { shortDate } from '../../lib/dates'
import styles from './AddApplication.module.css'
import { ApplicationForm } from './ApplicationForm'

// Full screen on a phone, and a panel on the right side on the web.
export function AddApplication({ backTo }: { backTo: string }) {
  const navigate = useNavigate()
  // Keeps the filters of the list behind the form.
  const { search } = useLocation()
  const panel = useRef<HTMLDialogElement>(null)
  const [edited, setEdited] = useState(false)
  const [saved, setSaved] = useState<Application>()
  // Asks before typed text is lost, also for the browser's back button.
  const hasUnsavedText = edited && !saved
  const blocker = useBlocker(hasUnsavedText)
  // The same for a refresh or a closed tab, with the browser's own message.
  useBeforeUnload((event) => {
    if (hasUnsavedText) event.preventDefault()
  })

  useEffect(() => {
    if (!panel.current?.open) panel.current?.showModal()
    // Ready to type at once, also after "Add another".
    if (!saved) document.getElementById('companyName')?.focus()
  }, [saved])

  const close = () => void navigate({ pathname: backTo, search })

  return (
    <dialog
      ref={panel}
      className={styles.panel}
      aria-labelledby="add-title"
      onCancel={(event) => {
        // The Escape key.
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        // The dark area beside the panel belongs to the dialog itself.
        const box = event.currentTarget.getBoundingClientRect()
        if (event.target === event.currentTarget && event.clientX < box.left) close()
      }}
    >
      <div aria-hidden="true" className={styles.shapes}>
        <span className={styles.yellow} />
        <span className={styles.grey} />
        <span className={styles.light} />
      </div>
      <div className={styles.content}>
        {saved ? (
          <Saved application={saved} onAddAnother={() => setSaved(undefined)} />
        ) : (
          <>
            <div className={styles.top}>
              <h1 id="add-title">Add application</h1>
              <button type="button" aria-label="Close" className={styles.close} onClick={close}>
                <Icon name="close" size={22} />
              </button>
            </div>
            <ApplicationForm
              onEdit={() => setEdited(true)}
              onSaved={(application) => {
                setEdited(false)
                setSaved(application)
              }}
            />
          </>
        )}
      </div>

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Leave without saving?"
        subtitle="What you typed will be lost."
      >
        <div className={styles.pair}>
          <Button variant="dangerOutline" onClick={() => blocker.proceed?.()}>
            Leave
          </Button>
          <Button onClick={() => blocker.reset?.()}>Keep editing</Button>
        </div>
      </Dialog>
    </dialog>
  )
}

function Saved({ application, onAddAnother }: { application: Application; onAddAnother: () => void }) {
  const reminderDays = useMe().data?.profile?.reminderDays ?? 14
  const title = useRef<HTMLHeadingElement>(null)

  // Screen readers continue from here, because the form is gone.
  useEffect(() => title.current?.focus(), [])

  return (
    <section className={styles.saved}>
      <Logo size={92} />
      <h1 id="add-title" ref={title} tabIndex={-1}>
        Saved
      </h1>
      <p className={styles.what}>
        <strong>{application.role}</strong>
        {application.companyName}, applied {shortDate(application.dateApplied)}
      </p>
      <p className={styles.reminder}>If it stays quiet for {reminderDays} days, we’ll ask you “Jawab aya?”</p>
      <div className={styles.pair}>
        <LinkButton variant="outline" to={`/applications/${application.id}`}>
          View
        </LinkButton>
        <Button onClick={onAddAnother}>Add another</Button>
      </div>
    </section>
  )
}
