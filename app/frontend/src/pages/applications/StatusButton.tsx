import { type KeyboardEvent, useState } from 'react'
import type { ListedApplication } from '../../api/applications'
import { Dialog } from '../../components/ui/Dialog'
import { Icon } from '../../components/ui/Icon'
import { Popover } from '../../components/ui/Popover'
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
  const [open, setOpen] = useState(false)
  const { status, companyName, role } = application

  const look = {
    type: 'button',
    className: styles.button,
    'aria-label': `Change status of ${companyName}, ${role}`,
    children: <StatusPill status={status} icon="down" />,
  } as const

  function choose(next: Status, close: () => void) {
    close()
    if (next !== status) onChange(next)
  }

  if (asMenu) {
    return (
      <Popover
        label="Update status"
        width={220}
        height={statuses.length * 50 + 18}
        button={(props) => <button {...look} {...props} />}
      >
        {(close) => <StatusList current={status} onChoose={(next) => choose(next, close)} />}
      </Popover>
    )
  }

  return (
    <>
      <button {...look} aria-haspopup="dialog" onClick={() => setOpen(true)} />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Update status"
        subtitle={`${companyName}, ${role}`}
      >
        <StatusList current={status} onChoose={(next) => choose(next, () => setOpen(false))} />
      </Dialog>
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
