import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import type { Application } from '../../api/applications'
import { useMe } from '../../api/me'
import { Button, LinkButton } from '../../components/ui/Button'
import { Logo } from '../../components/ui/Logo'
import { shortDate } from '../../lib/dates'
import styles from './AddApplication.module.css'
import { ApplicationForm } from './ApplicationForm'
import type { CompanyChoice } from './CompanyField'
import { FormPanel } from './FormPanel'

// "Add application here" on a company page.
export function AddToCompany() {
  const { id = '' } = useParams()
  return <AddApplication backTo={`/companies/${id}`} />
}

export function AddApplication({ backTo }: { backTo: string }) {
  const [isEdited, setIsEdited] = useState(false)
  const [saved, setSaved] = useState<Application>()
  // Filled in when the user comes from a company. "Add another" starts empty.
  const state = useLocation().state as { company?: CompanyChoice } | null
  const [company, setCompany] = useState(state?.company)

  // Ready to type at once, also after "Add another".
  useEffect(() => {
    if (!saved) document.getElementById(company ? 'role' : 'companyName')?.focus()
  }, [saved, company])

  return (
    <FormPanel
      title={saved ? undefined : 'Add application'}
      backTo={backTo}
      hasUnsavedText={isEdited && !saved}
    >
      {saved ? (
        <Saved application={saved} onAddAnother={() => setSaved(undefined)} />
      ) : (
        <ApplicationForm
          company={company}
          onEdit={() => setIsEdited(true)}
          onSaved={(application) => {
            setIsEdited(false)
            setCompany(undefined)
            setSaved(application)
          }}
        />
      )}
    </FormPanel>
  )
}

function Saved({ application, onAddAnother }: { application: Application; onAddAnother: () => void }) {
  const reminderDays = useMe().data?.profile?.reminderDays ?? 14
  const title = useRef<HTMLHeadingElement>(null)

  // Screen readers continue from here, because the form is gone.
  useEffect(() => title.current?.focus(), [])

  return (
    <section className={styles.saved}>
      <Logo size={92} />
      <h1 id="panel-title" ref={title} tabIndex={-1}>
        Saved
      </h1>
      <p className={styles.what}>
        <strong>{application.role}</strong>
        {application.companyName}, applied {shortDate(application.dateApplied)}
      </p>
      <p className={styles.reminder}>If it stays quiet for {reminderDays} days, we’ll ask you “Jawab aya?”</p>
      <div className={styles.buttons}>
        <LinkButton variant="outline" to={`/applications/${application.id}`}>
          View
        </LinkButton>
        <Button onClick={onAddAnother}>Add another</Button>
      </div>
    </section>
  )
}
