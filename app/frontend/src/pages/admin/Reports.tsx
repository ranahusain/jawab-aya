import { type Report, useAdminRequest } from '../../api/admin'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { shortDate } from '../../lib/dates'
import type { SectionProps } from './AdminPage'
import styles from './AdminPage.module.css'
import { ChooseMergeDialog, CompanyDialog, ConfirmDialog, getProblem } from './dialogs'

const reasons: Record<Report['reason'], string> = {
  details_wrong: 'The name, city or website is wrong',
  score_wrong: 'The score looks wrong',
  listed_twice: 'This company is listed twice',
  works_here: 'I work here and want to respond',
  many_entries: 'Many entries at once',
}

const flagText = ({ entries }: Report) => `${entries} students added it in one hour`

export function Reports({ data, ask, onMessage }: SectionProps) {
  const change = useAdminRequest()

  function pauseButton(report: Report) {
    const { id, name, paused } = report.company
    return (
      <Button
        variant={report.reason === 'many_entries' && !paused ? 'dark' : 'outline'}
        onClick={() =>
          ask((props) => (
            <ConfirmDialog
              {...props}
              title={paused ? `Turn ${name}’s score back on?` : `Pause ${name}’s score?`}
              subtitle={paused ? 'You can pause it again at any time.' : 'You can turn it back on at any time.'}
              button={paused ? 'Turn on' : 'Pause score'}
              doneMessage={paused ? 'The score is back on' : 'The score is paused'}
              request={{ path: `/companies/${id}/pause`, body: { paused: !paused } }}
              history={{ of: name, companyIds: [id] }}
            >
              <p>
                {paused
                  ? 'Students will see the score again.'
                  : 'Students will see “We’re checking this score” instead of the number. Their own lists don’t change.'}
              </p>
              {report.entries !== null && (
                <p className={styles.warning}>
                  <Icon name="alert" />
                  {flagText(report)}
                </p>
              )}
            </ConfirmDialog>
          ))
        }
      >
        {paused ? 'Turn score back on' : 'Pause score'}
      </Button>
    )
  }

  return (
    <Card className={styles.tableCard}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Company</th>
            <th>Reason</th>
            <th>Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.reports.map((report) => (
            <tr key={report.id}>
              <td>
                <strong>{report.company.name}</strong>
                {report.company.city}
                {report.company.paused && <span className={styles.flag}>Score paused</span>}
              </td>
              <td>
                {reasons[report.reason]}
                {report.message && <q className={styles.message}>{report.message}</q>}
                {report.entries !== null && (
                  <span className={styles.flag}>
                    <Icon name="alert" size={17} />
                    {flagText(report)}
                  </span>
                )}
              </td>
              <td data-label="Date">{shortDate(report.sentOn)}</td>
              <td>
                <div className={styles.buttons}>
                  {report.reason === 'details_wrong' && (
                    <Button
                      variant="dark"
                      onClick={() => ask((props) => <CompanyDialog company={report.company} {...props} />)}
                    >
                      Edit company
                    </Button>
                  )}
                  {report.reason === 'listed_twice' && (
                    <Button
                      variant="dark"
                      onClick={() => ask((props) => <ChooseMergeDialog other={report.company} {...props} />)}
                    >
                      Merge
                    </Button>
                  )}
                  {(report.company.paused || !['details_wrong', 'listed_twice'].includes(report.reason)) &&
                    pauseButton(report)}
                  <Button
                    variant="outline"
                    disabled={change.isPending}
                    onClick={() =>
                      change.mutate(
                        { path: `/reports/${report.id}/check` },
                        {
                          onSuccess: () => onMessage('Marked as checked'),
                          onError: (error) => onMessage(getProblem(error) ?? ''),
                        },
                      )
                    }
                  >
                    Mark as checked
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
