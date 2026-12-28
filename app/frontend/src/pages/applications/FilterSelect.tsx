import { Icon } from '../../components/ui/Icon'
import styles from './FilterSelect.module.css'

type Props = {
  name: string
  // The choice that turns the filter off.
  all: string
  options: Record<string, string>
  value?: string
  onChange: (value: string) => void
}

// Shows its own name until the user chooses something. Then it turns yellow.
export function FilterSelect({ name, all, options, value, onChange }: Props) {
  return (
    <div className={styles.filter}>
      <select
        aria-label={`Filter by ${name.toLowerCase()}`}
        data-chosen={value ? true : undefined}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{value ? all : name}</option>
        {Object.entries(options).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <Icon name="down" size={18} />
    </div>
  )
}
