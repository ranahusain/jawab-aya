import { type FormEvent, useState } from 'react'
import { type CollectedRecord, useAdminRequest } from '../../api/admin'
import { ApiError } from '../../api/client'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ChoiceGroup } from '../../components/ui/ChoiceGroup'
import { TextField } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { addDays, shortDate, today } from '../../lib/dates'
import { type CompanyChoice, CompanyField } from '../application/CompanyField'
import type { SectionProps } from './AdminPage'
import styles from './AdminPage.module.css'
import { ConfirmDialog, getProblem } from './dialogs'

// The database counts an application after this many days.
const daysToCount = 30

export function Records(props: SectionProps) {
  return (
    <>
      <RecordForm {...props} />
      <RecordList {...props} />
    </>
  )
}

const emptyForm = {
  company: { name: '' } as CompanyChoice,
  city: '',
  dateApplied: '',
  gotReply: null as 'yes' | 'no' | null,
  repliedOn: '',
  type: null as 'job' | 'internship' | null,
  pay: null as 'paid' | 'unpaid' | 'not_sure' | null,
  agreed: false,
}

type Errors = Partial<Record<string, string>>

// P4 after P1, P2 and P3.
function nextCode(records: CollectedRecord[]) {
  const numbers = records.map(({ personCode }) => Number(/^P(\d+)$/.exec(personCode)?.[1] ?? 0))
  return `P${Math.max(0, ...numbers) + 1}`
}

function RecordForm({ data, onMessage }: SectionProps) {
  const [personCode, setPersonCode] = useState(() => nextCode(data.records))
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Errors>({})
  const save = useAdminRequest()

  function change(changes: Partial<typeof emptyForm>) {
    setForm((current) => ({ ...current, ...changes }))
    setErrors({})
    save.reset()
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (save.isPending) return

    const found: Errors = {}
    if (!form.company.name.trim()) found.companyName = 'Enter the company name'
    if (!form.dateApplied) found.dateApplied = 'Enter the date they applied'
    if (!form.gotReply) found.gotReply = 'Choose one first'
    if (form.gotReply === 'yes' && !form.repliedOn) found.repliedOn = 'Enter the date of the reply'
    if (!form.agreed) found.agreed = 'Tick the box to continue'
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }

    save.mutate(
      {
        path: '/records',
        body: {
          companyId: form.company.id,
          companyName: form.company.name,
          companyCity: form.company.id ? undefined : form.city,
          personCode,
          dateApplied: form.dateApplied,
          repliedOn: form.gotReply === 'yes' ? form.repliedOn : undefined,
          type: form.type ?? undefined,
          pay: form.type === 'internship' ? (form.pay ?? undefined) : undefined,
          agreed: form.agreed,
        },
      },
      {
        onSuccess: () => {
          // The code stays, because one person often has several companies.
          setForm(emptyForm)
          onMessage(`Saved for ${personCode.toUpperCase()}`)
        },
        onError: (error) => {
          if (error instanceof ApiError && error.details.fields) setErrors(error.details.fields)
        },
      },
    )
  }

  const problem = Object.keys(errors).length > 0 ? undefined : getProblem(save.error)

  return (
    <Card>
      <h2 className={styles.heading}>
        <Icon name="plus" size={22} />
        Add a record you checked
      </h2>
      <p className={styles.intro}>
        For people who don’t use the app. Someone with their own account already counts, so don’t add them here.
      </p>
      <form className={styles.recordForm} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Person"
          hint="A code, never a name. Use the same code each time for the same person."
          autoComplete="off"
          maxLength={8}
          value={personCode}
          error={errors.personCode}
          onChange={(event) => {
            setPersonCode(event.target.value)
            change({})
          }}
        />
        <CompanyField value={form.company} error={errors.companyName} onChange={(company) => change({ company })} />
        {!form.company.id && form.company.name.trim() !== '' && (
          <TextField
            label="City (optional)"
            hint="A company we don’t have yet is listed at once."
            autoComplete="off"
            maxLength={60}
            value={form.city}
            error={errors.companyCity}
            onChange={(event) => change({ city: event.target.value })}
          />
        )}
        <TextField
          label="Date applied"
          type="date"
          min="2000-01-01"
          max={today()}
          hint={`It counts ${daysToCount} days after this date.`}
          value={form.dateApplied}
          error={errors.dateApplied}
          onChange={(event) => change({ dateApplied: event.target.value })}
        />
        <ChoiceGroup
          label="Did a person at the company reply?"
          options={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'No reply' },
          ]}
          value={form.gotReply}
          error={errors.gotReply}
          onChange={(gotReply) => change({ gotReply })}
        />
        {form.gotReply === 'yes' && (
          <TextField
            label="Date of the first reply"
            hint="A rejection counts. An automatic email doesn’t."
            type="date"
            min={form.dateApplied || '2000-01-01'}
            max={today()}
            value={form.repliedOn}
            error={errors.repliedOn}
            onChange={(event) => change({ repliedOn: event.target.value })}
          />
        )}
        <ChoiceGroup
          label="Type (optional)"
          options={[
            { value: 'job', label: 'Job' },
            { value: 'internship', label: 'Internship' },
          ]}
          value={form.type}
          onChange={(type) => change({ type })}
        />
        {form.type === 'internship' && (
          <ChoiceGroup
            label="Pay (optional)"
            options={[
              { value: 'paid', label: 'Paid' },
              { value: 'unpaid', label: 'Unpaid' },
              { value: 'not_sure', label: 'Not sure' },
            ]}
            value={form.pay}
            onChange={(pay) => change({ pay })}
          />
        )}
        <div className={styles.wide}>
          <label className={styles.agree}>
            <input
              type="checkbox"
              checked={form.agreed}
              aria-describedby={errors.agreed ? 'agreed-error' : undefined}
              onChange={(event) => change({ agreed: event.target.checked })}
            />
            I checked this with the person, and they agree.
          </label>
          {errors.agreed && (
            <p id="agreed-error" role="alert" className={styles.error}>
              {errors.agreed}
            </p>
          )}
        </div>
        {problem && (
          <div className={styles.wide}>
            <Alert>{problem}</Alert>
          </div>
        )}
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save record'}
        </Button>
      </form>
    </Card>
  )
}

function RecordList({ data, ask }: SectionProps) {
  return (
    <Card className={styles.tableCard}>
      <div className={styles.listTop}>
        <h2 className={styles.heading}>
          <Icon name="applications" size={22} />
          Records you added
        </h2>
        <Button
          variant="outline"
          onClick={() =>
            ask((props) => (
              <ConfirmDialog
                {...props}
                title="Update all scores now?"
                subtitle="This also happens by itself every Monday."
                button="Update scores"
                doneMessage="The scores are updated"
                request={{ path: '/scores/refresh' }}
              >
                <p>
                  Do this after adding several records, not after each one. Then a change can’t point to one person.
                </p>
              </ConfirmDialog>
            ))
          }
        >
          Update scores now
        </Button>
      </div>
      {data.records.length === 0 ? (
        <p className={styles.quiet}>No records yet. A score opens with 5 people for one company.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Company</th>
              <th>Person</th>
              <th>Applied</th>
              <th>Reply</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.records.map((record) => {
              const countsFrom = addDays(record.dateApplied, daysToCount)
              return (
                <tr key={record.id}>
                  <td>
                    <strong>{record.companyName}</strong>
                    {record.city}
                  </td>
                  <td data-label="Person">{record.personCode}</td>
                  <td data-label="Applied">
                    {shortDate(record.dateApplied)}
                    {countsFrom > today() && <span className={styles.note}>Counts from {shortDate(countsFrom)}</span>}
                  </td>
                  <td data-label="Reply">{record.repliedOn ? shortDate(record.repliedOn) : 'No reply'}</td>
                  <td>
                    <div className={styles.buttons}>
                      <Button
                        variant="outline"
                        aria-label={`Delete the record of ${record.personCode} for ${record.companyName}`}
                        onClick={() =>
                          ask((props) => (
                            <ConfirmDialog
                              {...props}
                              title="Delete this record?"
                              subtitle="You can’t undo this."
                              button="Delete"
                              isDanger
                              doneMessage="Record deleted"
                              request={{ method: 'DELETE', path: `/records/${record.id}` }}
                            >
                              <p>
                                {record.personCode} at {record.companyName}. The score changes at the next update.
                              </p>
                            </ConfirmDialog>
                          ))
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Card>
  )
}
