import { useId, useState } from 'react'
import { type AdminPageData, useAdminRequest } from '../../api/admin'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import type { SectionProps } from './AdminPage'
import styles from './AdminPage.module.css'
import { getProblem, MergeDialog } from './dialogs'

const states = { open: 'Showing', locked: 'Locked', paused: 'Paused', unlisted: 'None', rejected: 'None' }

export function Duplicates(props: SectionProps) {
  return props.data.duplicates.map((pair) => <Pair key={pair[0].id + pair[1].id} pair={pair} {...props} />)
}

function Pair({ pair, ask, onMessage }: SectionProps & { pair: AdminPageData['duplicates'][number] }) {
  const [first, second] = pair
  // A better guess: the one with a score, a website, or the shorter name.
  const [keepId, setKeepId] = useState(() => {
    const points = (one: typeof first) => (one.state === 'open' ? 2 : 0) + (one.website ? 1 : 0)
    const difference = points(second) - points(first) || first.name.length - second.name.length
    return difference > 0 ? second.id : first.id
  })
  const name = useId()
  const change = useAdminRequest()
  const [keep, other] = keepId === first.id ? [first, second] : [second, first]

  return (
    <Card>
      <fieldset className={styles.pairs}>
        <legend>
          <strong>Are these the same company?</strong> Choose the name to keep.
        </legend>
        {pair.map((company) => (
          <label key={company.id} className={styles.choice}>
            <span className={styles.choiceName}>
              <input
                type="radio"
                name={name}
                checked={company.id === keepId}
                onChange={() => setKeepId(company.id)}
              />
              {company.name}
            </span>
            <span className={styles.facts}>
              <span>City</span>
              <strong>{company.city ?? 'Not added'}</strong>
              <span>Website</span>
              <strong>{company.website?.replace(/^https?:\/\/(www\.)?|\/$/g, '') ?? 'Not added'}</strong>
              <span>Score</span>
              <strong>{states[company.state]}</strong>
            </span>
            <strong>{company.id === keepId ? 'Keep this name' : 'Will become another name'}</strong>
          </label>
        ))}
      </fieldset>
      <div className={styles.buttons}>
        <Button variant="dark" onClick={() => ask((props) => <MergeDialog keep={keep} other={other} {...props} />)}>
          Merge
        </Button>
        <Button
          variant="outline"
          disabled={change.isPending}
          onClick={() =>
            change.mutate(
              { path: `/companies/${first.id}/not-duplicate`, body: { otherId: second.id } },
              {
                onSuccess: () => onMessage('Saved. We won’t ask again.'),
                onError: (error) => onMessage(getProblem(error) ?? ''),
              },
            )
          }
        >
          Not a duplicate
        </Button>
      </div>
    </Card>
  )
}
