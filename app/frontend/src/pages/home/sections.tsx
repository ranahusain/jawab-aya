import { Link } from 'react-router'
import type { ListedApplication } from '../../api/applications'
import type { Home } from '../../api/home'
import { Card } from '../../components/ui/Card'
import { StatusPill } from '../../components/ui/StatusPill'
import { classNames } from '../../lib/classNames'
import { shortDate } from '../../lib/dates'
import { sourceLabels } from '../../lib/sources'
import styles from './sections.module.css'

export function Totals({ totals: { sent, replies, interviews, waiting } }: Pick<Home, 'totals'>) {
  const items = [
    { number: sent, label: 'sent' },
    { number: replies, label: replies === 1 ? 'reply' : 'replies' },
    { number: interviews, label: interviews === 1 ? 'interview' : 'interviews' },
    { number: waiting, label: 'waiting' },
  ]
  return (
    <Card className={styles.totals} aria-label="Totals">
      {items.map(({ number, label }) => (
        <p key={label}>
          <strong>{number}</strong> {label}
        </p>
      ))}
    </Card>
  )
}

// With more applications than this, the boxes would be too small.
const maxBoxes = 10

export function SourceChart({ sources }: Pick<Home, 'sources'>) {
  const most = Math.max(...sources.map((row) => row.sent))
  return (
    <Card>
      <h2 className={styles.title}>Replies by source</h2>
      {sources.length === 0 ? (
        <p className={styles.grey}>Choose where you applied, such as LinkedIn, to see where replies come from.</p>
      ) : (
        <>
          <p className={styles.legend}>
            <span>
              <span aria-hidden="true" className={classNames(styles.box, styles.replied)} />
              Replied
            </span>
            <span>
              <span aria-hidden="true" className={styles.box} />
              No reply yet
            </span>
          </p>
          <ul>
            {sources.map(({ source, sent, replies }) => (
              <li key={source} className={styles.source}>
                <span>{sourceLabels[source]}</span>
                <span aria-hidden="true" className={styles.bar} style={{ width: `${(sent / most) * 100}%` }}>
                  {getBoxes(sent, replies, most > maxBoxes).map((box, index) => (
                    <span
                      key={index}
                      className={classNames(styles.box, box.isReply && styles.replied)}
                      style={{ flexGrow: box.size }}
                    />
                  ))}
                </span>
                <strong>
                  {replies} of {sent}
                </strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

// One box for each application, or two long ones when there are many.
function getBoxes(sent: number, replies: number, isShort: boolean) {
  if (!isShort) return Array.from({ length: sent }, (_, index) => ({ isReply: index < replies, size: 1 }))
  return [
    { isReply: true, size: replies },
    { isReply: false, size: sent - replies },
  ].filter((box) => box.size > 0)
}

export function Latest({ applications }: { applications: ListedApplication[] }) {
  return (
    <Card className={styles.latest}>
      <div className={styles.latestTop}>
        <h2 className={styles.title}>Latest applications</h2>
        <Link to="/applications">See all</Link>
      </div>
      <ul>
        {applications.map(({ id, role, companyName, dateApplied, status }) => (
          <li key={id}>
            <Link to={`/applications/${id}`} className={styles.application}>
              <span>
                <strong>{role}</strong>
                {companyName}, {shortDate(dateApplied)}
              </span>
              <StatusPill status={status} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
