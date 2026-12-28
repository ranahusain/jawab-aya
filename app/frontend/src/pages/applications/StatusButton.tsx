import { type KeyboardEvent, type ToggleEvent, useId, useRef, useState } from 'react'
import type { ListedApplication } from '../../api/applications'
import { Dialog } from '../../components/ui/Dialog'
import { Icon } from '../../components/ui/Icon'
import { StatusPill } from '../../components/ui/StatusPill'
import { type Status, statuses } from '../../lib/status'
import styles from './StatusButton.module.css'

type Props = {
  application: ListedApplication
  onChange: (status: Status) => void
  // A small menu beside the button on the web, or a pop-up on a phone.
  asMenu?: boolean
}

// The status label. Pressing it lets the user change the status.
export function StatusButton({ application, onChange, asMenu = false }: Props) {
  const menuId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const { status, companyName, role } = application

  function choose(next: Status) {
    if (asMenu) menu.current?.hidePopover()
    else setOpen(false)
    if (next !== status) onChange(next)
  }

  // Puts the menu under the button, or above it when there is no space.
  function placeMenu(event: ToggleEvent<HTMLDivElement>) {
    if (event.newState !== 'open' || !button.current) return
    const box = button.current.getBoundingClientRect()
    const height = 7 * 50 + 18
    const below = box.bottom + 6
    const top = below + height > window.innerHeight ? Math.max(8, box.top - height - 6) : below
    event.currentTarget.style.top = `${top + window.scrollY}px`
    event.currentTarget.style.left = `${box.left - 8 + window.scrollX}px`
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-label={`Change status of ${companyName}, ${role}`}
        aria-haspopup="dialog"
        {...(asMenu ? { popoverTarget: menuId } : { onClick: () => setOpen(true) })}
      >
        <StatusPill status={status} icon="down" />
      </button>
      {asMenu ? (
        <div
          ref={menu}
          id={menuId}
          popover="auto"
          role="dialog"
          aria-label="Update status"
          className={styles.menu}
          onBeforeToggle={placeMenu}
          onToggle={(event) => setOpen(event.newState === 'open')}
        >
          {open && <StatusList current={status} onChoose={choose} />}
        </div>
      ) : (
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title="Update status"
          subtitle={`${companyName}, ${role}`}
        >
          <StatusList current={status} onChoose={choose} />
        </Dialog>
      )}
    </>
  )
}

function StatusList({ current, onChoose }: { current: Status; onChoose: (status: Status) => void }) {
  // The arrow keys move up and down, as well as Tab.
  function handleKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const step = event.key === 'ArrowDown' ? 1 : -1
    const next = buttons.findIndex((item) => item === document.activeElement) + step
    buttons.at(next % buttons.length)?.focus()
  }

  return (
    <ul onKeyDown={handleKeyDown}>
      {statuses.map((status) => (
        <li key={status}>
          <button
            type="button"
            className={styles.option}
            aria-current={status === current ? true : undefined}
            // Starts at the current status when the list opens.
            ref={status === current ? focusFirst : undefined}
            onClick={() => onChoose(status)}
          >
            <StatusPill status={status} />
            {status === current && <Icon name="check" />}
          </button>
        </li>
      ))}
    </ul>
  )
}

function focusFirst(button: HTMLButtonElement | null) {
  button?.focus()
}
