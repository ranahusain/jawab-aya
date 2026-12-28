const pakistanDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' })

// "Today" always means the date in Pakistan, written as 2026-12-27.
export function today() {
  return pakistanDay.format(new Date())
}

// The date in Pakistan at an exact moment, such as an interview time.
export function dateOf(moment: string) {
  return pakistanDay.format(new Date(moment))
}

export function daysSince(date: string) {
  return Math.max(0, Math.round((Date.parse(today()) - Date.parse(date)) / (24 * 60 * 60 * 1000)))
}

// 5 Dec, or 5 Dec 2025 when it was in another year.
export function shortDate(date: string) {
  const thisYear = date.slice(0, 4) === today().slice(0, 4)
  return format(date, { day: 'numeric', month: 'short', year: thisYear ? undefined : 'numeric' })
}

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

// 3 Dec 2026
export function fullDate(date: string) {
  return format(date, { day: 'numeric', month: 'short', year: 'numeric' })
}

// 5 January
export function longDate(date: string) {
  return format(date, { day: 'numeric', month: 'long' })
}

// Sunday 27 December
export function weekdayAndDate(date: string) {
  return `${format(date, { weekday: 'long' })} ${longDate(date)}`
}

function format(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(date))
}

// An interview time, always in Pakistan time.
export function interviewParts(moment: string) {
  const date = dateOf(moment)
  const at = new Date(moment)
  const time = (locale: string, hour12: boolean) =>
    new Intl.DateTimeFormat(locale, {
      hour: hour12 ? 'numeric' : '2-digit',
      minute: '2-digit',
      hourCycle: hour12 ? 'h12' : 'h23',
      timeZone: 'Asia/Karachi',
    }).format(at)
  return {
    date,
    // 11:00, for a time field.
    clock: time('en-GB', false),
    // Tuesday, Tue, 29 and 11:00 AM
    weekday: format(date, { weekday: 'long' }),
    shortWeekday: format(date, { weekday: 'short' }),
    day: format(date, { day: 'numeric' }),
    time: time('en-US', true),
  }
}

// In 2 days, Tomorrow, Today, Yesterday or 3 days ago.
export function fromToday(date: string) {
  const days = Math.round((Date.parse(date) - Date.parse(today())) / (24 * 60 * 60 * 1000))
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  return days > 0 ? `In ${days} days` : `${-days} days ago`
}
