import { type FormEvent, useState } from 'react'
import type { Application, StatusUpdate } from '../../api/applications'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ChoiceGroup } from '../../components/ui/ChoiceGroup'
import { Dialog } from '../../components/ui/Dialog'
import { TextField } from '../../components/ui/Field'
import { interviewParts, today } from '../../lib/dates'
import { type Status, statuses, statusLabels } from '../../lib/status'
import { getStatusProblem } from '../../lib/useStatusChange'
import styles from './StatusDialog.module.css'

type Props = {
  open: boolean
  application: Application
  onClose: () => void
  onSave: (update: StatusUpdate) => Promise<void>
}

export function StatusDialog({ open, application, onClose, onSave }: Props) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Update status"
      subtitle={`${application.companyName}, ${application.role}`}
    >
      <StatusForm application={application} onSave={onSave} onDone={onClose} />
    </Dialog>
  )
}

type FormProps = Pick<Props, 'application' | 'onSave'> & { onDone: () => void }

function StatusForm({ application, onSave, onDone }: FormProps) {
  const { status: current, timeline, dateApplied, interviewAt } = application
  const currentDate = timeline.at(-1)?.date ?? dateApplied
  const interview = interviewAt ? interviewParts(interviewAt) : undefined

  const [status, setStatus] = useState<Status>(current)
  const [date, setDate] = useState(currentDate)
  const [interviewDate, setInterviewDate] = useState(interview?.date ?? '')
  const [interviewTime, setInterviewTime] = useState(interview?.clock ?? '')
  const [errors, setErrors] = useState<{ date?: string; interviewDate?: string; interviewTime?: string }>({})
  const [problem, setProblem] = useState<string>()
  const [isSaving, setIsSaving] = useState(false)

  function choose(next: Status) {
    setStatus(next)
    // A new status usually happened today.
    setDate(next === current ? currentDate : today())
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
        label="New status"
        inColumns
        options={statuses.map((value) => ({ value, label: statusLabels[value] }))}
        value={status}
        onChange={choose}
      />
      <TextField
        id="status-date"
        label="Date of this update"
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
        {isSaving ? 'Saving…' : 'Save status'}
      </Button>
    </form>
  )
}
