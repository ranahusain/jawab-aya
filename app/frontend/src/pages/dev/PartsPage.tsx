import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ChoiceGroup } from '../../components/ui/ChoiceGroup'
import { Dialog } from '../../components/ui/Dialog'
import { SelectField, TextArea, TextField } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { StatusPill } from '../../components/ui/StatusPill'
import { Toast } from '../../components/ui/Toast'
import { statuses } from '../../lib/status'
import styles from './PartsPage.module.css'

// Every shared part in one place, to compare with the design.
export function PartsPage() {
  const [type, setType] = useState<'job' | 'internship' | null>('job')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [toastOpen, setToastOpen] = useState(false)

  return (
    <>
      <PageHeader title="Shared parts" subtitle="Only on your computer">
        <Button icon="plus">Add application</Button>
      </PageHeader>

      <div className={styles.columns}>
        <Card className={styles.stack}>
          <h2>Buttons</h2>
          <div className={styles.row}>
            <Button>Main</Button>
            <Button variant="outline" icon="calendar">
              Add to calendar
            </Button>
            <Button variant="dark">Dark</Button>
            <Button variant="dangerOutline" icon="trash">
              Delete
            </Button>
            <Button variant="danger">Delete for good</Button>
            <Button disabled>Off</Button>
            <Button variant="link">Skip for now</Button>
          </div>
          <Button size="large" fullWidth>
            Save application
          </Button>
        </Card>

        <Card tone="yellow" className={styles.stack}>
          <h2>Pop-ups and messages</h2>
          <div className={styles.row}>
            <Button variant="dark" onClick={() => setDialogOpen(true)}>
              Open pop-up
            </Button>
            <Button variant="outline" onClick={() => setToastOpen(!toastOpen)}>
              Show message
            </Button>
          </div>
          <div className={styles.row}>
            {statuses.map((status) => (
              <StatusPill key={status} status={status} />
            ))}
          </div>
        </Card>

        <Card className={styles.stack}>
          <h2>Fields</h2>
          <TextField label="Company" icon="search" placeholder="Search or type a name" />
          <TextField label="Role" placeholder="For example, React intern" error="Enter the role you applied for" />
          <TextField label="Date applied" type="date" defaultValue="2026-12-27" hint="Today is already filled in." />
        </Card>

        <Card className={styles.stack}>
          <h2>More fields</h2>
          <ChoiceGroup
            label="Type"
            value={type}
            onChange={setType}
            options={[
              { value: 'job', label: 'Job' },
              { value: 'internship', label: 'Internship' },
            ]}
          />
          <SelectField label="Where you applied">
            <option>LinkedIn</option>
            <option>Rozee.pk</option>
          </SelectField>
          <TextArea label="Notes" />
        </Card>
      </div>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Update status"
        subtitle="Company B, Junior developer"
      >
        <TextField label="Date of this update" type="date" defaultValue="2026-12-27" />
        <Button fullWidth onClick={() => setDialogOpen(false)}>
          Save status
        </Button>
      </Dialog>

      {toastOpen && (
        <Toast
          message="Company B is now Replied"
          action={{ label: 'Undo', onClick: () => setToastOpen(false) }}
        />
      )}
    </>
  )
}
