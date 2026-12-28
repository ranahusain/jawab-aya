const pakistanDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' })

// A date in Pakistan, written as 2026-12-27. Pakistan has no summer time, so
// every day has 24 hours.
export function daysAgo(days: number) {
  return pakistanDay.format(Date.now() - days * 24 * 60 * 60 * 1000)
}
