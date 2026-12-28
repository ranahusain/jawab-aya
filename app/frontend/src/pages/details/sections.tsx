import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import type { Application } from '../../api/applications'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { shortDate } from '../../lib/dates'
import { statusLabels } from '../../lib/status'
import styles from './sections.module.css'

export function Timeline({ events }: { events: Application['timeline'] }) {
  return (
    <Card>
      <h2 className={styles.title}>Timeline</h2>
      <ol className={styles.timeline}>
        {events.map((event) => (
          <li key={event.id}>
            <strong>{event.status === 'interview' ? 'Interview scheduled' : statusLabels[event.status]}</strong>
            {shortDate(event.date)}
          </li>
        ))}
      </ol>
    </Card>
  )
}

export function JobDescription({ text }: { text: string | null }) {
  const [isOpen, setIsOpen] = useState(false)
  const short = text && shorten(text)
  return (
    <Card>
      <h2 className={styles.title}>Job description</h2>
      {text ? (
        <>
          <p className={styles.text}>{isOpen ? text : short}</p>
          {short !== text && (
            <button
              type="button"
              className={styles.more}
              aria-expanded={isOpen}
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? 'Show less' : 'Read more'}
            </button>
          )}
        </>
      ) : (
        <>
          <p className={styles.grey}>Save it here in case the company deletes the post.</p>
          <AddLink field="jobDescription">Add job description</AddLink>
        </>
      )}
    </Card>
  )
}

// The first lines, cut after a whole word.
function shorten(text: string) {
  const start = text.split('\n').slice(0, 4).join('\n')
  if (start === text && text.length <= 240) return text
  const words = start.length <= 240 ? start : start.slice(0, 220).replace(/\s+\S*$/, '')
  return `${words.replace(/[\s.,;:]+$/, '')}…`
}

const typeLabels = { job: 'Job', internship: 'Internship' }
const payLabels = { paid: 'Paid', unpaid: 'Unpaid', not_sure: 'Not sure' }

export function DetailsCard({ application }: { application: Application }) {
  const { type, pay, monthlyAmount, cvLabel, contact, jobLink } = application
  const amount = monthlyAmount === null ? '' : `, Rs ${monthlyAmount.toLocaleString('en')} a month`
  const rows: { label: string; field: string; value: ReactNode }[] = [
    { label: 'Type', field: 'type', value: type && typeLabels[type] },
    { label: 'Pay', field: 'pay', value: pay && payLabels[pay] + amount },
    { label: 'CV version', field: 'cvLabel', value: cvLabel },
    { label: 'Contact', field: 'contact', value: contact },
    {
      label: 'Job link',
      field: 'jobLink',
      value: jobLink && (
        <a href={jobLink} target="_blank" rel="noopener noreferrer" className={styles.link}>
          Open job post
        </a>
      ),
    },
  ]
  return (
    <Card className={styles.details}>
      <h2 className={styles.title}>Details</h2>
      <dl>
        {rows.map(({ label, field, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value || (
                <AddLink field={field} label={`Add ${label === 'CV version' ? label : label.toLowerCase()}`}>
                  Add
                </AddLink>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

export function Notes({ text }: { text: string | null }) {
  return (
    <Card>
      <div className={styles.notesTop}>
        <h2 className={styles.title}>Notes</h2>
        <span className={styles.private}>
          <Icon name="lock" size={18} />
          Only you can see this
        </span>
      </div>
      {text ? <p className={styles.text}>{text}</p> : <AddLink field="notes">Add a note</AddLink>}
    </Card>
  )
}

// Opens the edit form at one field.
function AddLink({ field, label, children }: { field: string; label?: string; children: string }) {
  return (
    <Link to={`edit#${field}`} preventScrollReset aria-label={label} className={styles.link}>
      <Icon name="plus" />
      {children}
    </Link>
  )
}
