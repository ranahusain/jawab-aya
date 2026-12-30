import { Dialog } from '../ui/Dialog'
import { Icon } from '../ui/Icon'
import styles from './ScoreRulesDialog.module.css'

const rules = [
  ['Only older applications count', 'We wait 30 days, so companies get time to answer.'],
  ['One count for each student', 'Nobody can push a score up or down alone.'],
  [
    'A real answer is a reply',
    'An invite, a rejection or a personal message. Automatic emails don’t count.',
  ],
  ['5 students or no score', 'This keeps every student’s result private.'],
  ['The usual wait is the middle one', 'So one very late reply doesn’t change it much.'],
  ['Updated in batches', 'Usually on Monday, so a change can’t point to one student.'],
] as const

export function ScoreRulesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="How scores work"
      subtitle="The same rules for every company."
    >
      <ul className={styles.rules}>
        {rules.map(([title, text]) => (
          <li key={title} className={styles.rule}>
            <Icon name="check" size={22} />
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.note}>Scores show reports from app users and from students we asked in person, not every applicant.</p>
    </Dialog>
  )
}
