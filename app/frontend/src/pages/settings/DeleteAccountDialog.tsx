import { type FormEvent, useState } from 'react'
import { useHome } from '../../api/home'
import { useDeleteAccount, useDownloadList } from '../../api/me'
import { markAccountDeleted } from '../../auth/accountDeleted'
import { signOut } from '../../auth/supabase'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { TextField } from '../../components/ui/Field'
import styles from './DeleteAccountDialog.module.css'

type Props = { open: boolean; onClose: () => void }

export function DeleteAccountDialog({ open, onClose }: Props) {
  return (
    <Dialog open={open} onClose={onClose} title="Delete your account?">
      <DeleteForm onCancel={onClose} />
    </Dialog>
  )
}

function DeleteForm({ onCancel }: { onCancel: () => void }) {
  const count = useHome().data?.totals.sent
  const list = useDownloadList()
  const account = useDeleteAccount()
  const [text, setText] = useState('')
  // After deleting, it stays busy until the Welcome page opens.
  const isBusy = account.isPending || account.isSuccess
  const isReady = text.trim() === 'DELETE' && !isBusy

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isReady) return
    account.mutate(undefined, {
      onSuccess: () => {
        markAccountDeleted()
        void signOut()
      },
    })
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <p className={styles.text}>{getWarning(count)} You can’t undo this.</p>
      {count !== 0 && (
        <div className={styles.copy}>
          <strong>Want to keep a copy first?</strong>
          <Button variant="outline" icon="download" disabled={list.isPending} onClick={() => list.mutate()}>
            Download my applications (CSV)
          </Button>
          {list.isError && <Alert>The download didn’t work. Please try again.</Alert>}
        </div>
      )}
      <TextField
        label="Type DELETE to confirm"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {account.isError && <Alert>That didn’t work. Please try again.</Alert>}
      <div className={styles.buttons}>
        <Button type="submit" variant="danger" fullWidth disabled={!isReady}>
          {isBusy ? 'Deleting…' : 'Delete for good'}
        </Button>
        <Button fullWidth disabled={isBusy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function getWarning(count: number | undefined) {
  if (count === 0) return 'Your account will be permanently removed.'
  if (count === 1) return 'Your application, with its notes and history, will be permanently removed.'
  return `All ${count ?? 'your'} applications, with their notes and history, will be permanently removed.`
}
