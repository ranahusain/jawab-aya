import { useId } from 'react'
import { classNames } from '../../lib/classNames'
import styles from './ChoiceGroup.module.css'
import { Icon } from './Icon'

type Props<T extends string | number> = {
  // Goes on the first choice, so a link can lead to it.
  id?: string
  label: string
  // Two columns, for choices that don't fit in one row.
  inColumns?: boolean
  options: { value: T; label: string }[]
  value: T | null
  onChange: (value: T) => void
}

// A row of big buttons where only one can be chosen, such as Job or Internship.
export function ChoiceGroup<T extends string | number>({ id, label, inColumns, options, value, onChange }: Props<T>) {
  const name = useId()
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{label}</legend>
      <div className={classNames(styles.options, inColumns && styles.columns)}>
        {options.map((option, index) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              id={index === 0 ? id : undefined}
              name={name}
              className={styles.input}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.value === value && <Icon name="check" size={18} />}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
