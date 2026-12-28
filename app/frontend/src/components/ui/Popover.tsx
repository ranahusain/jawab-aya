import { type ReactNode, type Ref, type ToggleEvent, useId, useRef, useState } from 'react'
import styles from './Popover.module.css'

// Goes on the button that opens the menu.
type ButtonProps = {
  ref: Ref<HTMLButtonElement>
  popoverTarget: string
  'aria-expanded': boolean
  'aria-haspopup': 'dialog'
}

type Props = {
  label: string
  // The size, to see if there is space under the button.
  width: number
  height: number
  button: (props: ButtonProps) => ReactNode
  children: (close: () => void) => ReactNode
}

// A small box beside a button. The browser's own popover closes it on Escape
// or a click outside, and keeps it above everything else.
export function Popover({ label, width, height, button, children }: Props) {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  // Under the button, or above it when there is no space.
  function place(event: ToggleEvent<HTMLDivElement>) {
    if (event.newState !== 'open' || !buttonRef.current) return
    const target = buttonRef.current.getBoundingClientRect()
    const below = target.bottom + 6
    const top = below + height > window.innerHeight ? Math.max(8, target.top - height - 6) : below
    const left = Math.max(8, Math.min(target.left - 8, document.documentElement.clientWidth - width - 16))
    event.currentTarget.style.top = `${top + window.scrollY}px`
    event.currentTarget.style.left = `${left + window.scrollX}px`
  }

  return (
    <>
      {button({ ref: buttonRef, popoverTarget: id, 'aria-expanded': open, 'aria-haspopup': 'dialog' })}
      <div
        ref={boxRef}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        className={styles.box}
        style={{ width }}
        onBeforeToggle={place}
        onToggle={(event) => setOpen(event.newState === 'open')}
      >
        {open && children(() => boxRef.current?.hidePopover())}
      </div>
    </>
  )
}
