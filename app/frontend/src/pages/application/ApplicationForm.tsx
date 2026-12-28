import { type FormEvent, useRef, useState } from 'react'
import { type Application, type NewApplication, type Repeat, useAddApplication } from '../../api/applications'
import { ApiError } from '../../api/client'
import { Alert } from '../../components/ui/Alert'
import { Button, LinkButton } from '../../components/ui/Button'
import { ChoiceGroup } from '../../components/ui/ChoiceGroup'
import { SelectField, TextArea, TextField } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { shortDate, today } from '../../lib/dates'
import styles from './ApplicationForm.module.css'
import { type CompanyChoice, CompanyField } from './CompanyField'

const emptyForm = {
  company: { name: '' } as CompanyChoice,
  role: '',
  dateApplied: '',
  type: null as 'job' | 'internship' | null,
  source: '',
  pay: null as 'paid' | 'unpaid' | 'not_sure' | null,
  monthlyAmount: '',
  jobLink: '',
  jobDescription: '',
  cvLabel: '',
  contact: '',
  notes: '',
}

type Form = typeof emptyForm
type TextName = { [Name in keyof Form]: Form[Name] extends string ? Name : never }[keyof Form]
type Errors = Record<string, string | undefined>

type Props = {
  onSaved: (application: Application) => void
  // Tells the page that closing would lose something.
  onEdit: () => void
}

export function ApplicationForm({ onSaved, onEdit }: Props) {
  const [form, setForm] = useState<Form>(() => ({ ...emptyForm, dateApplied: today() }))
  const [errors, setErrors] = useState<Errors>({})
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [repeat, setRepeat] = useState<Repeat>()
  const add = useAddApplication()
  // Changes at once, so very fast clicks can't save the same thing twice.
  const isSaving = useRef(false)

  function change(changes: Partial<Form>, ...fields: string[]) {
    setForm((current) => ({ ...current, ...changes }))
    setErrors((current) => ({ ...current, ...Object.fromEntries(fields.map((name) => [name, undefined])) }))
    setRepeat(undefined)
    onEdit()
  }

  // Everything a plain text field needs.
  const text = (name: TextName) => ({
    id: name,
    value: form[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => change({ [name]: event.target.value }, name),
  })

  function showErrors(found: Errors) {
    setErrors(found)
    // Goes to the first wrong field on the page.
    const names = Object.keys(found)
    const field = [...document.querySelectorAll<HTMLElement>('[data-application-form] [id]')].find((element) =>
      names.includes(element.id),
    )
    field?.focus()
  }

  function save(saveAnyway: boolean) {
    if (isSaving.current) return

    const found: Errors = {}
    if (!form.company.name.trim()) found.companyName = 'Enter the company name'
    if (!form.role.trim()) found.role = 'Enter the role you applied for'
    if (!form.dateApplied) found.dateApplied = 'Enter the date you applied'
    else if (form.dateApplied > today()) found.dateApplied = 'The date can’t be in the future'
    if (Object.keys(found).length > 0) {
      showErrors(found)
      return
    }

    const application: NewApplication = {
      companyId: form.company.id,
      companyName: form.company.name,
      role: form.role,
      dateApplied: form.dateApplied,
      type: form.type ?? undefined,
      source: form.source || undefined,
      pay: form.pay ?? undefined,
      // The amount is only asked for paid work.
      monthlyAmount:
        form.pay === 'paid' && form.monthlyAmount ? Number(form.monthlyAmount.replace(/[,\s]/g, '')) : undefined,
      jobLink: form.jobLink,
      jobDescription: form.jobDescription,
      cvLabel: form.cvLabel,
      contact: form.contact,
      notes: form.notes,
      saveAnyway,
    }

    isSaving.current = true
    add.mutate(application, {
      onSettled: () => {
        isSaving.current = false
      },
      onSuccess: (answer) => onSaved(answer.application),
      onError: (error) => {
        if (!(error instanceof ApiError)) return
        if (error.details.repeat) setRepeat(error.details.repeat as Repeat)
        if (error.details.fields) showErrors(error.details.fields)
      },
    })
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!repeat) save(false)
  }

  const problem = add.error && getProblem(add.error)

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate data-application-form>
      <div className={styles.fields}>
        <CompanyField
          value={form.company}
          error={errors.companyName}
          onChange={(company) => change({ company }, 'companyName')}
        />
        <TextField label="Role" placeholder="For example, React intern" maxLength={120} required {...text('role')} />
        <TextField
          label="Date applied"
          type="date"
          min="2000-01-01"
          max={today()}
          required
          hint="Today is already filled in."
          {...text('dateApplied')}
        />
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen(!detailsOpen)}
        >
          {detailsOpen ? 'Fewer details' : 'Add more details'}
          <Icon name={detailsOpen ? 'up' : 'down'} size={22} />
        </button>

        {detailsOpen && (
          <>
            <p className={styles.note}>All of these are optional.</p>
            <ChoiceGroup
              label="Type"
              value={form.type}
              onChange={(type) => change({ type })}
              options={[
                { value: 'job', label: 'Job' },
                { value: 'internship', label: 'Internship' },
              ]}
            />
            <SelectField label="Where you applied" {...text('source')}>
              <option value="">Choose one</option>
              <option value="linkedin">LinkedIn</option>
              <option value="rozee">Rozee.pk</option>
              <option value="email">Email</option>
              <option value="company_website">Company website</option>
              <option value="referral">Referral</option>
              <option value="other">Other</option>
            </SelectField>
            <ChoiceGroup
              label="Pay"
              value={form.pay}
              onChange={(pay) => change({ pay })}
              options={[
                { value: 'paid', label: 'Paid' },
                { value: 'unpaid', label: 'Unpaid' },
                { value: 'not_sure', label: 'Not sure' },
              ]}
            />
            {form.pay === 'paid' && (
              <TextField
                label="Monthly amount"
                before="Rs"
                inputMode="numeric"
                autoComplete="off"
                maxLength={12}
                {...text('monthlyAmount')}
              />
            )}
            <TextField
              label="Job link"
              type="url"
              placeholder="https://"
              autoComplete="off"
              maxLength={2000}
              {...text('jobLink')}
            />
            <TextArea
              label="Job description"
              maxLength={20000}
              hint="Paste it here. Companies often delete the post."
              {...text('jobDescription')}
            />
            <TextField
              label="CV version"
              autoComplete="off"
              maxLength={60}
              hint="Just a name, so you remember which CV you sent."
              {...text('cvLabel')}
            />
            <TextField
              label="Contact person"
              placeholder="Name or email"
              autoComplete="off"
              maxLength={120}
              {...text('contact')}
            />
            <TextArea label="Notes" rows={3} maxLength={5000} {...text('notes')} />
          </>
        )}
      </div>

      <div className={styles.footer}>
        {problem && <Alert>{problem}</Alert>}
        {repeat ? (
          <>
            <div role="alert" className={styles.repeat}>
              <Icon name="alert" size={24} />
              <p>
                You already applied to {repeat.companyName} for {repeat.role} on {shortDate(repeat.dateApplied)}.
              </p>
            </div>
            <div className={styles.pair}>
              <LinkButton variant="dark" to={`/applications/${repeat.id}`}>
                View it
              </LinkButton>
              <Button variant="outline" disabled={add.isPending} onClick={() => save(true)}>
                {add.isPending ? 'Saving…' : 'Save anyway'}
              </Button>
            </div>
          </>
        ) : (
          <Button type="submit" size="large" fullWidth disabled={add.isPending}>
            {add.isPending ? 'Saving…' : 'Save application'}
          </Button>
        )}
      </div>
    </form>
  )
}

// The message above the button. Wrong fields and repeats have their own message.
function getProblem(error: Error) {
  if (error instanceof ApiError) {
    if (error.details.fields || error.details.repeat) return undefined
    if (error.status < 500) return error.message
  }
  return 'That didn’t work. Please try again.'
}
