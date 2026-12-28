import { type ReactNode, useEffect, useId, useRef } from 'react'
import styles from './Dialog.module.css'
import { Icon } from './Icon'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
}

// A pop-up. It slides up from the bottom on a phone and is centred on the web.
// The browser's own <dialog> keeps the keyboard inside it and closes on Escape.
export function Dialog({ open, onClose, title, subtitle, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dark area behind the pop-up lands on the dialog itself.
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      {open && (
        <div className={styles.content}>
          <div className={styles.top}>
            <div>
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            <button type="button" aria-label="Close" className={styles.close} onClick={() => ref.current?.close()}>
              <Icon name="close" size={22} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
