import { type ComponentProps, type ReactNode, useId } from 'react'
import { classNames } from '../../lib/classNames'
import styles from './Field.module.css'
import { Icon, type IconName } from './Icon'

type Common = { label: string; hint?: string; error?: string }

// Shared by every field: the label on top, and a hint or an error below.
function useField({ hint, error }: Common, givenId?: string) {
  const newId = useId()
  const id = givenId ?? newId
  const noteId = `${id}-note`
  const note = error ?? hint
  return {
    control: {
      id,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': note ? noteId : undefined,
    },
    note: note && (
      <p id={noteId} className={error ? styles.error : styles.hint}>
        {note}
      </p>
    ),
  }
}

type FrameProps = {
  id: string
  label: string
  note: ReactNode
  icon?: IconName
  // A short text inside the field, such as Rs.
  before?: string
  children: ReactNode
}

function Frame(props: FrameProps) {
  return (
    <div>
      <label htmlFor={props.id} className={styles.label}>
        {props.label}
      </label>
      <div className={styles.box}>
        {props.before && (
          <span aria-hidden="true" className={styles.before}>
            {props.before}
          </span>
        )}
        {props.children}
        {props.icon && (
          <span className={styles.icon}>
            <Icon name={props.icon} size={22} />
          </span>
        )}
      </div>
      {props.note}
    </div>
  )
}

export function TextField({
  label,
  hint,
  error,
  icon,
  before,
  id,
  className,
  ...rest
}: Common & { icon?: IconName; before?: string } & ComponentProps<'input'>) {
  const field = useField({ label, hint, error }, id)
  return (
    <Frame id={field.control.id} label={label} note={field.note} icon={icon} before={before}>
      <input
        type="text"
        className={classNames(styles.control, icon && styles.withIcon, before && styles.withText, className)}
        {...rest}
        {...field.control}
      />
    </Frame>
  )
}

export function TextArea({ label, hint, error, id, className, ...rest }: Common & ComponentProps<'textarea'>) {
  const field = useField({ label, hint, error }, id)
  return (
    <Frame id={field.control.id} label={label} note={field.note}>
      <textarea
        rows={4}
        className={classNames(styles.control, styles.area, className)}
        {...rest}
        {...field.control}
      />
    </Frame>
  )
}

export function SelectField({ label, hint, error, id, className, ...rest }: Common & ComponentProps<'select'>) {
  const field = useField({ label, hint, error }, id)
  return (
    <Frame id={field.control.id} label={label} note={field.note} icon="down">
      <select
        className={classNames(styles.control, styles.withIcon, className)}
        {...rest}
        {...field.control}
      />
    </Frame>
  )
}
