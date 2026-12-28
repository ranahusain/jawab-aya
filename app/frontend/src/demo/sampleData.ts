import type { Application } from '../api/applications'
import { addDays, today } from '../lib/dates'
import type { Status } from '../lib/status'
import { lastOf } from './lastOf'

type Sample = Pick<Application, 'companyName' | 'role' | 'source'> &
  Partial<Application> & {
    // How many days ago each status was set. The first one is the day of applying.
    history: [[Status, number], ...[Status, number][]]
  }

const jobDescription = `We are looking for a React intern to join our web team in Lahore for three months. You will build pages, fix bugs and work with our designers on real projects.

You should know HTML, CSS and JavaScript. React is a plus.

We offer a paid internship and flexible hours for students who are still at university.`

const interviewIn = (days: number, time: string) =>
  new Date(`${addDays(today(), days)}T${time}:00+05:00`).toISOString()

// Every company here is made up.
const samples = (): Sample[] => [
  { companyName: 'Sunrise Studio', role: 'UI intern', source: 'linkedin', history: [['applied', 1]] },
  { companyName: 'Test Labs', role: 'Backend developer', source: 'company_website', history: [['applied', 5]] },
  {
    companyName: 'Example Tech',
    role: 'React intern',
    source: 'linkedin',
    type: 'internship',
    pay: 'paid',
    monthlyAmount: 60_000,
    jobLink: 'https://example.com',
    jobDescription,
    cvLabel: 'CV v2',
    contact: 'Sara, HR team',
    notes: 'Revise React hooks. Ask about working hours.',
    interviewAt: interviewIn(2, '11:00'),
    history: [
      ['applied', 12],
      ['interview', 3],
    ],
  },
  { companyName: 'Sample Soft', role: 'Junior developer', source: 'rozee', history: [['applied', 16]] },
  { companyName: 'Placeholder Apps', role: 'Android intern', source: 'email', history: [['applied', 19]] },
  {
    companyName: 'Demo Digital',
    role: 'QA intern',
    source: 'email',
    history: [
      ['applied', 24],
      ['rejected', 15],
    ],
  },
  {
    companyName: 'Placeholder Systems',
    role: 'Frontend intern',
    source: 'linkedin',
    history: [
      ['applied', 41],
      ['no_reply', 10],
    ],
  },
]

// The dates follow today, so the demo always looks fresh.
export function makeSampleApplications(): Application[] {
  let eventId = 0
  return samples().map(({ history, ...sample }, index) => {
    const timeline = history.map(([status, days]) => ({
      id: ++eventId,
      status,
      date: addDays(today(), -days),
    }))
    return {
      id: `sample-${index + 1}`,
      companyId: `company-${index + 1}`,
      dateApplied: addDays(today(), -history[0][1]),
      type: null,
      pay: null,
      monthlyAmount: null,
      jobLink: null,
      jobDescription: null,
      cvLabel: null,
      contact: null,
      notes: null,
      status: lastOf(timeline).status,
      interviewAt: null,
      askAgainOn: null,
      ...sample,
      timeline,
    }
  })
}
