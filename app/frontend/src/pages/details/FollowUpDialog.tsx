import { useRef, useState } from 'react'
import type { Application } from '../../api/applications'
import { useMe } from '../../api/me'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { TextArea } from '../../components/ui/Field'
import { longDate } from '../../lib/dates'
import type { Source } from '../../lib/sources'
import styles from './FollowUpDialog.module.css'

type Props = {
  open: boolean
  application: Pick<Application, 'companyName' | 'role' | 'dateApplied' | 'source'>
  onClose: () => void
}

// Continues the sentence "I applied … on 5 December".
const sourceText: Record<Source, string> = {
  linkedin: ' through LinkedIn',
  rozee: ' through Rozee.pk',
  email: ' by email',
  company_website: ' through your website',
  referral: ' through a referral',
  other: '',
}

// A polite message to copy. The app never sends anything itself.
export function FollowUpDialog({ open, application, onClose }: Props) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Follow-up message"
      subtitle={`${application.companyName}, ${application.role}`}
    >
      <Message application={application} />
    </Dialog>
  )
}

function Message({ application }: Pick<Props, 'application'>) {
  const name = useMe().data?.profile?.displayName ?? ''
  const [text, setText] = useState(() => write(application, name))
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
        label="Your message"
        rows={11}
        className={styles.message}
        hint="Edit it if you like, then paste it in your email or LinkedIn. We don’t send it for you."
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setResult(undefined)
        }}
      />
      <Button fullWidth icon={result === 'copied' ? 'check' : 'copy'} onClick={() => void copy()}>
        <span role="status">
          {result === 'copied' ? 'Copied' : result === 'failed' ? 'Copy the marked text yourself' : 'Copy message'}
        </span>
      </Button>
    </>
  )
}

function write({ companyName, role, dateApplied, source }: Props['application'], name: string) {
  return `Assalam o Alaikum,

I applied for the ${role} role at ${companyName} on ${longDate(dateApplied)}${source ? sourceText[source] : ''}. I am still very interested.

Could you please share an update on my application?

Thank you,
${name}`
}
