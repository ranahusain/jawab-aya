import { type FormEvent, type ReactNode, useState } from 'react'
import { type AdminRequest, useAdminRequest, useHistory } from '../../api/admin'
import { ApiError } from '../../api/client'
import type { Company } from '../../api/companies'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { TextField } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { type CompanyChoice, CompanyField } from '../application/CompanyField'
import { ActionList } from './ActionList'
import styles from './AdminPage.module.css'

export function getProblem(error: Error | null) {
  if (!error) return undefined
  if (error instanceof ApiError && error.status < 500) return error.message
  return 'That didn’t work. Please try again.'
}

type Shared = { onClose: () => void; onDone: (message: string) => void }

type ConfirmProps = Shared & {
  title: string
  subtitle: string
  button: string
  isDanger?: boolean
  // Shown at the bottom of the page when it worked.
  doneMessage: string
  request: AdminRequest
  history?: { of: string; companyIds: string[] }
  children?: ReactNode
}

// Asks before every change that students will notice.
export function ConfirmDialog(props: ConfirmProps) {
  const change = useAdminRequest()
  const problem = getProblem(change.error)
  return (
    <Dialog open onClose={props.onClose} title={props.title} subtitle={props.subtitle}>
      {props.children}
      {props.history && <History {...props.history} />}
      {problem && <Alert>{problem}</Alert>}
      <div className={styles.pair}>
        <Button variant="outline" onClick={props.onClose}>
          Cancel
        </Button>
        <Button
          variant={props.isDanger ? 'danger' : 'dark'}
          disabled={change.isPending}
          onClick={() => change.mutate(props.request, { onSuccess: () => props.onDone(props.doneMessage) })}
        >
          {change.isPending ? 'Saving…' : props.button}
        </Button>
      </div>
    </Dialog>
  )
}

function History({ of, companyIds }: { of: string; companyIds: string[] }) {
  const { data } = useHistory(companyIds)
  if (!data?.length) return null
  return (
    <section className={styles.history}>
      <h3>
        <Icon name="clock" />
        History for {of}
      </h3>
      <ActionList actions={data} />
    </section>
  )
}

type MergeProps = Shared & { keep: Company; other: Company }

export function MergeDialog({ keep, other, ...shared }: MergeProps) {
  return (
    <ConfirmDialog
      {...shared}
      title="Merge these companies?"
      subtitle="You can’t undo this."
      button="Merge"
      doneMessage={`Merged into ${keep.name}`}
      request={{ path: `/companies/${keep.id}/merge`, body: { otherId: other.id } }}
      history={{ of: 'these companies', companyIds: [keep.id, other.id] }}
    >
      <p>
        <strong>{keep.name}</strong> stays. <strong>{other.name}</strong> becomes another name for it, so searching
        either one finds the same page.
      </p>
      <p>Applications from both are joined. The score changes at the next weekly update.</p>
    </ConfirmDialog>
  )
}

// First choose the company to merge into, when we didn't find one ourselves.
export function ChooseMergeDialog({ other, ...shared }: Shared & { other: Company }) {
  const [choice, setChoice] = useState<CompanyChoice>({ name: '' })
  const [error, setError] = useState<string>()
  const [keep, setKeep] = useState<Company>()

  if (keep) return <MergeDialog keep={keep} other={other} {...shared} />
  return (
    <Dialog
      open
      onClose={shared.onClose}
      title={`Merge ${other.name} into…`}
      subtitle="Choose the company that stays."
    >
      <form
        className={styles.chooser}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!choice.id) setError('Choose a company from the list')
          else if (choice.id === other.id) setError('This is the same company')
          else setKeep({ id: choice.id, name: choice.name, city: null })
        }}
      >
        <CompanyField
          value={choice}
          error={error}
          onChange={(company) => {
            setChoice(company)
            setError(undefined)
          }}
        />
        <Button type="submit" variant="dark" fullWidth>
          Next
        </Button>
      </form>
    </Dialog>
  )
}

type EditProps = Shared & { company: Company & { website: string | null }; isNew?: boolean }

// Corrects the name before a new company is listed, or later after a report.
export function CompanyDialog({ company, isNew, onClose, onDone }: EditProps) {
  const [form, setForm] = useState({
    name: company.name,
    city: company.city ?? '',
    website: company.website ?? '',
  })
  const save = useAdminRequest()
  const fields = save.error instanceof ApiError ? save.error.details.fields : undefined
  const problem = fields ? undefined : getProblem(save.error)

  const text = (name: keyof typeof form) => ({
    value: form[name],
    error: fields?.[name],
    autoComplete: 'off',
    onChange: (event: { target: { value: string } }) => {
      setForm({ ...form, [name]: event.target.value })
      save.reset()
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate(
      { method: 'PUT', path: `/companies/${company.id}`, body: form },
      { onSuccess: () => onDone(isNew ? `Approved ${form.name.trim()}` : 'Company saved') },
    )
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={isNew ? 'Approve this company?' : 'Edit company'}
      subtitle={isNew ? 'Every student will see it. Correct the name first.' : 'Every student sees these details.'}
    >
      <form className={styles.chooser} onSubmit={handleSubmit} noValidate>
        <TextField label="Company name" maxLength={120} {...text('name')} />
        <TextField label="City (optional)" maxLength={60} {...text('city')} />
        <TextField label="Website (optional)" type="url" placeholder="https://" maxLength={300} {...text('website')} />
        {problem && <Alert>{problem}</Alert>}
        <Button type="submit" variant="dark" fullWidth disabled={save.isPending}>
          {save.isPending ? 'Saving…' : isNew ? 'Approve' : 'Save'}
        </Button>
      </form>
    </Dialog>
  )
}
