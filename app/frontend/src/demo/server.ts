import type { Application, ApplicationValues, ListedApplication, StatusUpdate } from '../api/applications'
import type { CompanyPage, ListedCompany } from '../api/companies'
import type { Home } from '../api/home'
import type { Me } from '../api/me'
import { addDays, today } from '../lib/dates'
import type { Source } from '../lib/sources'
import type { Status } from '../lib/status'
import { lastOf } from './lastOf'
import { sampleCompanies } from './sampleCompanies'
import { makeSampleApplications } from './sampleData'

// Answers the demo's requests inside the browser, with the same rules as the
// real backend. Nothing is sent or saved, so a refresh starts again. Only
// feedback goes to the real backend (see api/feedback.ts).

const reminderDays = 14
const pageSize = 20
const replies: Status[] = ['replied', 'interview', 'offer', 'rejected']

// The newest one is first.
let applications = makeSampleApplications()
let lastId = 1000

class Refusal extends Error {
  readonly status: number
  readonly details: object

  constructor(status: number, details: object) {
    super('The demo refused this request')
    this.status = status
    this.details = details
  }
}

const refuse = (status: number, error: string) => new Refusal(status, { error })
const clean = (text = '') => text.trim().replace(/\s+/g, ' ')
const isSame = (a: string, b: string) => clean(a).toLowerCase() === clean(b).toLowerCase()

export function answerInDemo(path: string, method: string, body: unknown): Response {
  const url = new URL(path, window.location.origin)
  try {
    const answer = findAnswer(method, url, body)
    return typeof answer === 'string' ? new Response(answer) : Response.json(answer)
  } catch (error) {
    if (error instanceof Refusal) return Response.json(error.details, { status: error.status })
    throw error
  }
}

function findAnswer(method: string, { pathname, searchParams }: URL, body: unknown): object | string {
  const [area, id, action] = pathname.slice(1).split('/').map(decodeURIComponent)
  if (area === 'me' && method === 'GET') return getMe()
  if (area === 'home') return getHome()
  if (area === 'companies') {
    if (!id) return listCompanies(searchParams)
    if (id === 'search') return searchCompanies(searchParams.get('q') ?? '')
    if (id === 'cities') return { cities: [...new Set(sampleCompanies.map((one) => one.city))].sort() }
    if (action === 'reports') return { sent: true }
    return { company: getCompany(id) }
  }
  if (area === 'applications') {
    if (!id) return method === 'POST' ? add(body as ApplicationValues) : list(searchParams)
    const application = find(id)
    if (action === 'status') return saveStatus(application, body as StatusUpdate)
    if (action === 'undo') return undo(application, (body as { eventId: number }).eventId)
    if (action === 'not-yet') return askLater(application)
    if (action === 'calendar') return makeCalendarFile(application)
    if (method === 'PUT') return edit(application, body as ApplicationValues)
    if (method === 'DELETE') return remove(application)
    return { application }
  }
  throw refuse(404, 'This is not in the demo')
}

function find(id: string) {
  const application = applications.find((one) => one.id === id)
  if (!application) throw refuse(404, 'This application doesn’t exist')
  return application
}

// Saves a changed copy, because the pages may still show the old one.
function replace(changed: Application) {
  applications = applications.map((one) => (one.id === changed.id ? changed : one))
}

function withTimeline(application: Application, timeline: Application['timeline']): Application {
  const sorted = timeline.toSorted((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  return { ...application, timeline: sorted, status: lastOf(sorted).status }
}

const getMe = (): Me => ({
  profile: { displayName: 'Ayesha', reminderDays, consentedAt: new Date().toISOString() },
})

const toListed = ({ id, companyName, role, dateApplied, source, status, interviewAt, timeline }: Application) =>
  ({
    id,
    companyName,
    role,
    dateApplied,
    source,
    status,
    interviewAt,
    statusOn: lastOf(timeline).date,
  }) satisfies ListedApplication

const newestFirst = (some: Application[]) => some.toSorted((a, b) => b.dateApplied.localeCompare(a.dateApplied))

function getHome(): Home {
  const had = ({ status, timeline }: Application, kinds: Status[]) =>
    kinds.includes(status) || timeline.some((event) => kinds.includes(event.status))
  // A reply still counts after the user withdraws, and an interview after its result.
  const hasReply = (one: Application) =>
    replies.includes(one.status) || (one.status === 'withdrawn' && had(one, replies))
  const hadInterview = (one: Application) =>
    one.status === 'interview' ||
    (['offer', 'rejected', 'withdrawn'].includes(one.status) && had(one, ['interview']))

  const waiting = applications.filter((one) => one.status === 'applied')
  const questions = newestFirst(waiting)
    .reverse()
    .filter((one) => (one.askAgainOn ?? addDays(one.dateApplied, reminderDays)) <= today())

  const bySource = new Map<Source, { source: Source; sent: number; replies: number }>()
  for (const one of applications) {
    if (!one.source) continue
    const count = bySource.get(one.source) ?? { source: one.source, sent: 0, replies: 0 }
    count.sent += 1
    if (hasReply(one)) count.replies += 1
    bySource.set(one.source, count)
  }

  const anHourAgo = Date.now() - 60 * 60 * 1000
  const [nextInterview] = applications
    .flatMap(({ id, companyName, role, status, interviewAt }) =>
      status === 'interview' && interviewAt && Date.parse(interviewAt) > anHourAgo
        ? [{ id, companyName, role, interviewAt }]
        : [],
    )
    .sort((a, b) => Date.parse(a.interviewAt) - Date.parse(b.interviewAt))

  return {
    totals: {
      sent: applications.length,
      replies: applications.filter(hasReply).length,
      interviews: applications.filter(hadInterview).length,
      waiting: waiting.length,
    },
    sources: [...bySource.values()].sort((a, b) => b.sent - a.sent || b.replies - a.replies),
    nextInterview: nextInterview ?? null,
    question: questions[0] ?? null,
    questionCount: questions.length,
    latest: newestFirst(applications).slice(0, 3).map(toListed),
  }
}

function list(query: URLSearchParams) {
  const search = clean(query.get('search') ?? '').toLowerCase()
  const status = query.get('status')
  const source = query.get('source')
  const date = query.get('date')
  const page = Number(query.get('page') ?? 0)

  const found = newestFirst(applications).filter(
    (one) =>
      (one.companyName.toLowerCase().includes(search) || one.role.toLowerCase().includes(search)) &&
      (!status || one.status === status) &&
      (!source || one.source === source) &&
      (date !== 'week' || one.dateApplied >= addDays(today(), -7)) &&
      (date !== 'month' || one.dateApplied >= addDays(today(), -30)) &&
      (date !== 'older' || one.dateApplied <= addDays(today(), -31)),
  )
  if (query.get('sort') === 'oldest') found.reverse()
  return {
    applications: found.slice(page * pageSize, (page + 1) * pageSize).map(toListed),
    total: found.length,
    nextPage: found.length > (page + 1) * pageSize ? page + 1 : undefined,
  }
}

function searchCompanies(text: string) {
  const names = new Map([
    ...sampleCompanies.map((one) => [one.id, one.name] as const),
    ...applications.map((one) => [one.companyId, one.companyName] as const),
  ])
  return {
    companies: [...names]
      .filter(([, name]) => name.toLowerCase().includes(clean(text).toLowerCase()))
      .slice(0, 5)
      .map(([id, name]) => ({ id, name, city: null })),
  }
}

const appliedTo = (id: string) => newestFirst(applications).find((one) => one.companyId === id)

function listCompanies(query: URLSearchParams) {
  const search = clean(query.get('search') ?? '').toLowerCase()
  const city = query.get('city')
  const sort = query.get('sort')
  const rate = ({ score }: ListedCompany) => (score.replied === null ? -1 : score.replied / (score.students ?? 1))
  const wait = ({ score }: ListedCompany) => score.medianDays ?? 1000

  const found = sampleCompanies
    .map((one): ListedCompany => ({ ...one, applied: Boolean(appliedTo(one.id)) }))
    .filter(
      (one) =>
        one.name.toLowerCase().includes(search) &&
        (!city || one.city === city) &&
        (!query.get('scored') || one.score.state === 'open') &&
        (!query.get('paid') || Boolean(one.score.internshipsPaid)),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'reply_rate') found.sort((a, b) => rate(b) - rate(a))
  if (sort === 'fastest') found.sort((a, b) => wait(a) - wait(b))
  return { companies: found, total: found.length }
}

function getCompany(id: string): CompanyPage {
  const own = appliedTo(id) ?? null
  const sample = sampleCompanies.find((one) => one.id === id)
  if (!sample && !own) throw refuse(404, 'This company doesn’t exist')
  // Scores change on Mondays.
  const daysSinceMonday = (new Date(today()).getUTCDay() + 6) % 7
  return {
    id,
    name: sample?.name ?? own?.companyName ?? '',
    city: sample?.city ?? null,
    website: sample ? 'https://example.com' : null,
    refreshedOn: sample ? addDays(today(), -daysSinceMonday) : null,
    score: sample?.score ?? {
      state: 'unlisted',
      students: null,
      replied: null,
      medianDays: null,
      internshipsPaid: null,
      internshipsTotal: null,
    },
    own,
  }
}

// The form in the shape of a saved application.
function read(form: ApplicationValues) {
  const fields: Record<string, string> = {}
  let jobLink = form.jobLink.trim()
  if (jobLink && !jobLink.includes('://')) jobLink = `https://${jobLink}`
  if (jobLink && !/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(jobLink)) {
    fields.jobLink = 'Enter a link such as https://example.com'
  }
  const amount = form.monthlyAmount
  if (amount !== undefined && !(Number.isInteger(amount) && amount >= 0)) {
    fields.monthlyAmount = 'Enter the amount in numbers'
  } else if (amount !== undefined && amount > 10_000_000) {
    fields.monthlyAmount = 'This amount is too large'
  }
  if (Object.keys(fields).length > 0) throw new Refusal(400, { error: 'Check the form', fields })

  const application = applications.find((one) => isSame(one.companyName, form.companyName))
  const sample = sampleCompanies.find((one) => isSame(one.name, form.companyName))
  const known = application ?? (sample && { companyId: sample.id, companyName: sample.name })
  return {
    companyId: known?.companyId ?? `company-${++lastId}`,
    companyName: known?.companyName ?? clean(form.companyName),
    role: form.role.trim(),
    dateApplied: form.dateApplied,
    type: form.type ?? null,
    source: form.source ?? null,
    pay: form.pay ?? null,
    monthlyAmount: amount ?? null,
    jobLink: jobLink || null,
    jobDescription: form.jobDescription.trim() || null,
    cvLabel: form.cvLabel.trim() || null,
    contact: form.contact.trim() || null,
    notes: form.notes.trim() || null,
  }
}

function add(form: ApplicationValues) {
  const values = read(form)
  const repeat = newestFirst(applications).find(
    (one) => one.companyId === values.companyId && isSame(one.role, values.role),
  )
  if (repeat && !form.saveAnyway) throw new Refusal(409, { error: 'You already applied for this', repeat })

  const application: Application = {
    ...values,
    id: `added-${++lastId}`,
    status: 'applied',
    interviewAt: null,
    askAgainOn: null,
    timeline: [{ id: ++lastId, status: 'applied', date: values.dateApplied }],
  }
  applications = [application, ...applications]
  return { application }
}

function edit(application: Application, form: ApplicationValues) {
  const values = read(form)
  const second = application.timeline[1]
  if (second && values.dateApplied > second.date) {
    throw refuse(400, 'This date is after a later entry in the timeline')
  }
  // The first entry in the timeline is the day of applying.
  const timeline = application.timeline.map((event, index) =>
    index === 0 ? { ...event, date: values.dateApplied } : event,
  )
  const changed = { ...application, ...values, timeline }
  replace(changed)
  return { application: changed }
}

function remove(application: Application) {
  applications = applications.filter((one) => one.id !== application.id)
  return { deleted: true }
}

function saveStatus(application: Application, { status, happenedOn, interviewAt }: StatusUpdate) {
  const date = happenedOn ?? today()
  if (date > today()) throw refuse(400, 'The date can’t be in the future')
  if (date < application.dateApplied) throw refuse(400, 'The date can’t be before you applied')

  const last = lastOf(application.timeline)
  const isNew = last.status !== status || last.date !== date
  const eventId = isNew ? ++lastId : null
  const changed = withTimeline(
    status === 'interview' && interviewAt !== undefined ? { ...application, interviewAt } : application,
    eventId === null ? application.timeline : [...application.timeline, { id: eventId, status, date }],
  )
  replace(changed)
  return { eventId, status: changed.status }
}

function undo(application: Application, eventId: number) {
  const timeline = application.timeline.filter((event) => event.id !== eventId)
  if (timeline.length === application.timeline.length) throw refuse(409, 'This change was already undone')
  const changed = withTimeline(application, timeline)
  replace(changed)
  return { status: changed.status }
}

function askLater(application: Application) {
  const askAgainOn = addDays(today(), reminderDays)
  replace({ ...application, askAgainOn })
  return { askAgainOn }
}

function makeCalendarFile({ id, companyName, role, interviewAt }: Application) {
  if (!interviewAt) throw refuse(404, 'This application has no interview time')
  const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, '')
  const start = Date.parse(interviewAt)
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jawab Aya//EN',
    'BEGIN:VEVENT',
    `UID:${id}@jawab-aya-demo`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + 60 * 60 * 1000)}`,
    `SUMMARY:${`Demo interview: ${role}, ${companyName}`.replace(/[\\;,]/g, '\\$&')}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
