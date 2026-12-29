import { useState } from 'react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import styles from './FeedbackCard.module.css'
import { FeedbackDialog } from './FeedbackDialog'

export function FeedbackCard() {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Card aria-label="Feedback" className={styles.card}>
      <div>
        <h2>Something confusing or missing?</h2>
        <p>Tell us. It takes a minute.</p>
      </div>
      <Button variant="outline" icon="feedback" onClick={() => setIsOpen(true)}>
        Give feedback
      </Button>
      <FeedbackDialog open={isOpen} onClose={() => setIsOpen(false)} />
    </Card>
  )
}
