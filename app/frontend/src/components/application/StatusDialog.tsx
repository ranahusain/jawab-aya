import { type FormEvent, useState } from 'react'
import type { Application, StatusUpdate } from '../../api/applications'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { ChoiceGroup } from '../ui/ChoiceGroup'
import { Dialog } from '../ui/Dialog'
import { TextField } from '../ui/Field'
import { interviewParts, today } from '../../lib/dates'
import { type Status, statuses, statusLabels } from '../../lib/status'
import { getStatusProblem } from '../../lib/useStatusChange'
import styles from './StatusDialog.module.css'

type Current = Pick<Application, 'status' | 'interviewAt'> & { date: string }

// "They replied" has fewer choices.
const replies: Status[] = ['replied', 'interview', 'offer', 'rejected']

type Props = {
  open: boolean
  application: Pick<Application, 'companyName' | 'role' | 'dateApplied'>
  // What is saved now. Without it, the pop-up asks what the company answered.
  current?: Current
  onClose: () => void
  onSave: (update: StatusUpdate) => Promise<void>
}

export function StatusDialog({ open, application, current, onClose, onSave }: Props) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={current ? 'Update status' : 'What did they say?'}
      subtitle={`${application.companyName}, ${application.role}`}
    >
      <StatusForm dateApplied={application.dateApplied} current={current} onSave={onSave} onDone={onClose} />
    </Dialog>
  )
}

type FormProps = Pick<Props, 'current' | 'onSave'> & { dateApplied: string; onDone: () => void }

function StatusForm({ dateApplied, current, onSave, onDone }: FormProps) {
  const interview = current?.interviewAt ? interviewParts(current.interviewAt) : undefined

  const [status, setStatus] = useState<Status>(current?.status ?? 'replied')
  const [date, setDate] = useState(current?.date ?? today())
  const [interviewDate, setInterviewDate] = useState(interview?.date ?? '')
  const [interviewTime, setInterviewTime] = useState(interview?.clock ?? '')
  const [errors, setErrors] = useState<{ date?: string; interviewDate?: string; interviewTime?: string }>({})
  const [problem, setProblem] = useState<string>()
  const [isSaving, setIsSaving] = useState(false)

  function choose(next: Status) {
    setStatus(next)
    // A new status usually happened today.
    setDate(next === current?.status ? current.date : today())
    setErrors({})
  }

  function check() {
    const found: typeof errors = {}
    if (!date) found.date = 'Enter the date of this update'
    else if (date > today()) found.date = 'The date can’t be in the future'
    else if (date < dateApplied) found.date = 'The date can’t be before you applied'
    if (status === 'interview') {
      if (interviewTime && !interviewDate) found.interviewDate = 'Enter the interview date'
      if (interviewDate && !interviewTime) found.interviewTime = 'Enter the interview time'
    }
    setErrors(found)
    const [first] = Object.keys(found)
    if (first) document.getElementById(`status-${first}`)?.focus()
    return !first
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (isSaving || !check()) return
    setIsSaving(true)
    setProblem(undefined)
    try {
      await onSave({
        status,
        happenedOn: date,
        // Pakistan is always 5 hours ahead of UTC.
        ...(status === 'interview' && {
          interviewAt: interviewDate ? `${interviewDate}T${interviewTime}:00+05:00` : null,
        }),
      })
      onDone()
    } catch (error) {
      setProblem(getStatusProblem(error))
      setIsSaving(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} noValidate>
      <ChoiceGroup
        label={current ? 'New status' : 'Their answer'}
        inColumns
        options={(current ? statuses : replies).map((value) => ({ value, label: statusLabels[value] }))}
        value={status}
        onChange={choose}
      />
      {!current && (
        <p className={styles.hint}>Automatic “we got your application” emails don’t count as a reply.</p>
      )}
      <TextField
        id="status-date"
        label={current ? 'Date of this update' : 'Reply date'}
        type="date"
        min={dateApplied}
        max={today()}
        value={date}
        error={errors.date}
        onChange={(event) => setDate(event.target.value)}
      />
      {status === 'interview' && (
        <div className={styles.interview}>
          <TextField
            id="status-interviewDate"
            label="Interview date"
            type="date"
            min={dateApplied}
            value={interviewDate}
            error={errors.interviewDate}
            onChange={(event) => setInterviewDate(event.target.value)}
          />
          <TextField
            id="status-interviewTime"
            label="Interview time"
            type="time"
            value={interviewTime}
            error={errors.interviewTime}
            onChange={(event) => setInterviewTime(event.target.value)}
          />
          <p>Pakistan time. Leave both empty if you don’t know yet.</p>
        </div>
      )}
      {problem && <Alert>{problem}</Alert>}
      <Button type="submit" fullWidth disabled={isSaving}>
        {isSaving ? 'Saving…' : current ? 'Save status' : 'Save reply'}
      </Button>
    </form>
  )
}
