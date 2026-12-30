import { type FormEvent, useState } from 'react'
import { ApiError } from '../../api/client'
import { type CompanyPage, type ReportReason, useSendReport } from '../../api/companies'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ChoiceGroup } from '../../components/ui/ChoiceGroup'
import { Dialog } from '../../components/ui/Dialog'
import { TextArea } from '../../components/ui/Field'
import styles from './dialogs.module.css'

const reasons: { value: ReportReason; label: string }[] = [
  { value: 'details_wrong', label: 'The name, city or website is wrong' },
  { value: 'score_wrong', label: 'The score looks wrong' },
  { value: 'listed_twice', label: 'This company is listed twice' },
  { value: 'works_here', label: 'I work here and want to respond' },
]

type Props = { company: CompanyPage; open: boolean; onClose: () => void }

export function ReportDialog({ company, open, onClose }: Props) {
  // Kept here, so the text is still there after closing the pop-up by mistake.
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [message, setMessage] = useState('')
  const [isMissing, setIsMissing] = useState(false)
  const report = useSendReport(company.id)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setIsMissing(!reason)
    if (!reason) {
      document.getElementById('report-reason')?.focus()
      return
    }
    report.mutate(
      { reason, message },
      {
        onSuccess: () => {
          setReason(null)
          setMessage('')
        },
      },
    )
  }

  function handleClose() {
    setIsMissing(false)
    if (!report.isPending) report.reset()
    onClose()
  }

  if (report.isSuccess) {
    return (
      <Dialog open={open} onClose={handleClose} isDone title="Shukriya!" subtitle="Your report was sent. We’ll check it.">
        <Button variant="outline" fullWidth autoFocus onClick={handleClose}>
          Close
        </Button>
      </Dialog>
    )
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Report a problem"
      subtitle={[company.name, company.city].filter(Boolean).join(', ')}
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <ChoiceGroup
          id="report-reason"
          label="What’s wrong?"
          inList
          options={reasons}
          value={reason}
          error={isMissing ? 'Choose one first' : undefined}
          onChange={(value) => {
            setReason(value)
            setIsMissing(false)
          }}
        />
        <TextArea
          label="Tell us more"
          rows={3}
          hint={reason === 'works_here' ? 'Add your work email if you want an answer.' : 'We don’t show who sent it.'}
          maxLength={1000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        {report.isError && (
          <Alert>
            {report.error instanceof ApiError && report.error.status < 500
              ? report.error.message
              : 'We couldn’t send it. Please try again.'}
          </Alert>
        )}
        <Button type="submit" fullWidth disabled={report.isPending}>
          {report.isPending ? 'Sending…' : 'Send report'}
        </Button>
      </form>
    </Dialog>
  )
}
