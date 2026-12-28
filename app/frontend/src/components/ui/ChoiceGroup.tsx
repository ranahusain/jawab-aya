import { useId } from 'react'
import styles from './ChoiceGroup.module.css'
import { Icon } from './Icon'

type Props<T extends string | number> = {
  label: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (value: T) => void
}

// A row of big buttons where only one can be chosen, such as Job or Internship.
export function ChoiceGroup<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  const name = useId()
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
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
