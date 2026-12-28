import { type Application, useDeleteApplication } from '../../api/applications'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import styles from './DeleteDialog.module.css'

type Props = {
  open: boolean
  application: Application
  onClose: () => void
  onDeleted: () => void
}

export function DeleteDialog({ open, application, onClose, onDeleted }: Props) {
  const request = useDeleteApplication(application.id)
  return (
    <Dialog open={open} onClose={onClose} title="Delete this application?">
      <p className={styles.text}>
        <strong>
          {application.companyName}, {application.role}.
        </strong>{' '}
        Its notes and timeline will be deleted too. You can’t undo this.
      </p>
      {request.isError && <Alert>That didn’t work. Please try again.</Alert>}
      <div className={styles.buttons}>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          disabled={request.isPending}
          onClick={() => request.mutate(undefined, { onSuccess: onDeleted })}
        >
          {request.isPending ? 'Deleting…' : 'Delete'}
        </Button>
      </div>
    </Dialog>
  )
}
