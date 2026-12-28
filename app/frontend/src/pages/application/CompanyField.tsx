import { type KeyboardEvent, useId, useState } from 'react'
import { type Company, useCompanySearch } from '../../api/companies'
import { TextField } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { classNames } from '../../lib/classNames'
import { useDebounced } from '../../lib/useDebounced'
import styles from './CompanyField.module.css'

export type CompanyChoice = { id?: string; name: string }

type Props = {
  value: CompanyChoice
  onChange: (company: CompanyChoice) => void
  error?: string
}

// A search box with suggestions. The user can also keep a name that is not in
// the list, and it becomes a new company.
export function CompanyField({ value, onChange, error }: Props) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  // The highlighted row when the arrow keys are used. -1 means none.
  const [active, setActive] = useState(-1)

  const typed = value.name.trim().replace(/\s+/g, ' ')
  const search = useCompanySearch(useDebounced(typed))
  const found = search.data ?? []
  const isListed = found.some((company) => company.name.toLowerCase() === typed.toLowerCase())
  // The last row adds the typed name as a new company.
  const rowCount = found.length + (isListed ? 0 : 1)
  const showList = open && typed.length >= 2

  function close() {
    setOpen(false)
    setActive(-1)
  }

  function choose(company?: Company) {
    onChange(company ? { id: company.id, name: company.name } : { name: typed })
    close()
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((row) => (row === -1 && step === -1 ? rowCount - 1 : (row + step + rowCount) % rowCount))
    } else if (event.key === 'Enter' && showList) {
      // Chooses a row. It must not send the form.
      event.preventDefault()
      if (active === -1) close()
      else choose(found[active])
    } else if (event.key === 'Escape' && showList) {
      // Closes the list, not the whole form.
      event.preventDefault()
      event.stopPropagation()
      close()
    }
  }

  return (
    <div className={styles.field}>
      <TextField
        id="companyName"
        label="Company"
        icon="search"
        placeholder="Search or type a name"
        autoComplete="off"
        maxLength={120}
        required
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        value={value.name}
        error={error}
        onChange={(event) => {
          onChange({ name: event.target.value })
          setOpen(true)
          setActive(-1)
        }}
        onBlur={close}
        onKeyDown={handleKeyDown}
      />
      <div
        className={styles.popup}
        hidden={!showList}
        // Keeps the cursor in the field, so the list stays open for the click.
        onMouseDown={(event) => event.preventDefault()}
      >
        {found.length > 0 && <p className={styles.heading}>{isListed ? 'Companies' : 'Similar names'}</p>}
        <ul id={listId} role="listbox" aria-label="Companies">
          {found.map((company, index) => (
            <li
              key={company.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={classNames(styles.row, index === active && styles.active)}
              onClick={() => choose(company)}
            >
              <Icon name="company" size={22} />
              <span>
                {company.name}
                {company.city && <span className={styles.city}>{company.city}</span>}
              </span>
            </li>
          ))}
          {!isListed && (
            <li
              id={`${listId}-${found.length}`}
              role="option"
              aria-selected={active === found.length}
              className={classNames(styles.row, styles.add, active === found.length && styles.active)}
              onClick={() => choose()}
            >
              <Icon name="plus" size={22} />
              <span>Add “{typed}” as new</span>
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
