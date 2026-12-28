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
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: thisYear ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}
