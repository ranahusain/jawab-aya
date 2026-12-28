import { type ReactNode, useEffect, useRef } from 'react'
import { useBeforeUnload, useBlocker, useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Icon } from '../../components/ui/Icon'
import styles from './FormPanel.module.css'

type Props = {
  // Without a title, the content needs its own heading with the id panel-title.
  title?: string
  // The page behind the panel.
  backTo: string
  hasUnsavedText: boolean
  children: ReactNode
}

// Full screen on a phone, and a panel on the right side on the web.
export function FormPanel({ title, backTo, hasUnsavedText, children }: Props) {
  const navigate = useNavigate()
  // Keeps the filters of the list behind the panel.
  const { search } = useLocation()
  const panel = useRef<HTMLDialogElement>(null)
  // Asks before typed text is lost, also for the browser's back button.
  const blocker = useBlocker(hasUnsavedText)
  // The same for a refresh or a closed tab, with the browser's own message.
  useBeforeUnload((event) => {
    if (hasUnsavedText) event.preventDefault()
  })

  useEffect(() => {
    if (!panel.current?.open) panel.current?.showModal()
  }, [])

  const close = () => void navigate({ pathname: backTo, search }, { preventScrollReset: true })

  return (
    <dialog
      ref={panel}
      className={styles.panel}
      aria-labelledby="panel-title"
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
        {title && (
          <div className={styles.top}>
            <h1 id="panel-title">{title}</h1>
            <button type="button" aria-label="Close" className={styles.close} onClick={close}>
              <Icon name="close" size={22} />
            </button>
          </div>
        )}
        {children}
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
