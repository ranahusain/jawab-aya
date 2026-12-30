import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { TextArea } from '../../components/ui/Field'
import styles from './InviteDialog.module.css'

const invite = `Salam! I use Jawab Aya? to keep track of my job applications. It also shows which companies actually reply. It’s free.

Join here: https://jawab-aya.vercel.app`

// A message to copy or share. It never says where the user applied.
export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Invite a classmate" subtitle="More students means more scores.">
      <Invite />
    </Dialog>
  )
}

function Invite() {
  const [text, setText] = useState(invite)
  const [result, setResult] = useState<'copied' | 'failed'>()
  const field = useRef<HTMLTextAreaElement>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setResult('copied')
    } catch {
      // Some browsers don't allow it, so the user can copy the marked text.
      field.current?.select()
      setResult('failed')
    }
  }

  return (
    <>
      <TextArea
        ref={field}
        label="Your invite"
        rows={7}
        hint="It doesn’t mention where you applied."
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setResult(undefined)
        }}
      />
      <Button fullWidth icon={result === 'copied' ? 'check' : 'copy'} onClick={() => void copy()}>
        <span aria-live="polite">
          {result === 'copied' ? 'Copied' : result === 'failed' ? 'Copy the marked text yourself' : 'Copy invite'}
        </span>
      </Button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.share}
      >
        Share on WhatsApp
      </a>
    </>
  )
}
