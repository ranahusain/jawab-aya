import { type FormEvent, useState } from 'react'
import { ApiError } from '../../api/client'
import { type Rating, useSendFeedback } from '../../api/feedback'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { ChoiceGroup } from '../ui/ChoiceGroup'
import { Dialog } from '../ui/Dialog'
import { TextArea, TextField } from '../ui/Field'
import styles from './FeedbackDialog.module.css'

const ratings: { value: Rating; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'okay', label: 'Okay' },
  { value: 'confusing', label: 'Confusing' },
]

export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Kept here, so the text is still there after closing the pop-up by mistake.
  const [rating, setRating] = useState<Rating | null>(null)
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [isMissing, setIsMissing] = useState(false)
  const feedback = useSendFeedback()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setIsMissing(!rating)
    if (!rating) {
      document.getElementById('feedback-rating')?.focus()
      return
    }
    feedback.mutate(
      { rating, message, contact },
      {
        onSuccess: () => {
          setRating(null)
          setMessage('')
          setContact('')
        },
      },
    )
  }

  function handleClose() {
    setIsMissing(false)
    // A message that is still on its way keeps its result for the next time.
    if (!feedback.isPending) feedback.reset()
    onClose()
  }

  if (feedback.isSuccess) {
    return (
      <Dialog
        open={open}
        onClose={handleClose}
        isDone
        title="Shukriya!"
        subtitle="Your feedback was sent. It helps us fix the right things first."
      >
        {/* The Send button is gone, so the keyboard needs a new place. */}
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
      title="Give feedback"
      subtitle="It goes to the person who builds this app."
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <ChoiceGroup
          id="feedback-rating"
          label="How was the app to use?"
          widths="1fr 1fr 1.3fr"
          options={ratings}
          value={rating}
          error={isMissing ? 'Choose one first' : undefined}
          onChange={(value) => {
            setRating(value)
            setIsMissing(false)
          }}
        />
        <TextArea
          label="What confused you, or what’s missing?"
          className={styles.message}
          maxLength={1000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <TextField
          label="Email or WhatsApp number (optional)"
          hint="Only if you want a reply. Otherwise this is anonymous."
          autoComplete="off"
          maxLength={100}
          value={contact}
          onChange={(event) => setContact(event.target.value)}
        />
        {feedback.isError && (
          <div ref={bringIntoView}>
            <Alert>{getProblem(feedback.error)}</Alert>
          </div>
        )}
        <Button type="submit" fullWidth disabled={feedback.isPending}>
          {feedback.isPending ? 'Sending…' : feedback.isError ? 'Try again' : 'Send feedback'}
        </Button>
      </form>
    </Dialog>
  )
}

// On a small phone the message could be just outside the pop-up.
function bringIntoView(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest' })
}

function getProblem(error: Error) {
  // The server explains what is wrong when it refuses the text itself.
  if (error instanceof ApiError && error.status < 500 && error.details.error) return error.details.error
  return 'We couldn’t send it. Your text is still here, so please try again.'
}
