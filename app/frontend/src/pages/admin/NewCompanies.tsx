import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { shortDate } from '../../lib/dates'
import type { SectionProps } from './AdminPage'
import styles from './AdminPage.module.css'
import { ChooseMergeDialog, CompanyDialog, ConfirmDialog, MergeDialog } from './dialogs'

export function NewCompanies({ data, ask }: SectionProps) {
  return (
    <Card className={styles.tableCard}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Suggested name</th>
            <th>Similar company we have</th>
            <th>Suggested on</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.pending.map((company) => {
            const { similar } = company
            const approve = (
              <Button
                key="approve"
                variant={similar ? 'outline' : 'dark'}
                onClick={() => ask((props) => <CompanyDialog isNew company={company} {...props} />)}
              >
                Approve
              </Button>
            )
            const merge = (
              <Button
                key="merge"
                variant={similar ? 'dark' : 'outline'}
                onClick={() =>
                  ask((props) =>
                    similar ? (
                      <MergeDialog keep={similar} other={company} {...props} />
                    ) : (
                      <ChooseMergeDialog other={company} {...props} />
                    ),
                  )
                }
              >
                Merge
              </Button>
            )
            return (
              <tr key={company.id}>
                <td>
                  <strong>{company.name}</strong>
                  {company.city}
                </td>
                <td data-label="Similar">
                  {similar ? (
                    <>
                      <strong>{similar.name}</strong>
                      {similar.city}
                    </>
                  ) : (
                    'None found'
                  )}
                </td>
                <td data-label="Suggested on">{shortDate(company.suggestedOn)}</td>
                <td>
                  <div className={styles.buttons}>
                    {/* The likely choice is first. */}
                    {similar ? [merge, approve] : [approve, merge]}
                    <Button
                      variant="outline"
                      onClick={() =>
                        ask((props) => (
                          <ConfirmDialog
                            {...props}
                            title={`Reject ${company.name}?`}
                            subtitle="You can’t undo this."
                            button="Reject"
                            isDanger
                            doneMessage={`Rejected ${company.name}`}
                            request={{ path: `/companies/${company.id}/reject` }}
                          >
                            <p>
                              It won’t be listed and can’t get a score. The student who added it keeps their
                              application.
                            </p>
                          </ConfirmDialog>
                        ))
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}
