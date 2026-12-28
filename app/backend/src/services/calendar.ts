type Interview = { id: string; role: string; companyName: string; interviewAt: string }

// 2026-12-29T06:00:00.000Z becomes 20261229T060000Z. The Z means UTC, so every
// calendar shows the right local time.
const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '')

const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

// The calendar standard allows 75 bytes on a line. Longer lines continue on
// the next one, after a space.
function fold(line: string) {
  let result = ''
  let size = 0
  for (const character of line) {
    const bytes = Buffer.byteLength(character)
    if (size + bytes > 75) {
      result += '\r\n '
      size = 1
    }
    result += character
    size += bytes
  }
  return result
}

// An .ics file, which phones, Google Calendar and Outlook can open. We don't
// know how long the interview takes, so it is one hour.
export function makeCalendarFile({ id, role, companyName, interviewAt }: Interview, now = new Date()) {
  const start = new Date(interviewAt)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jawab Aya//EN',
    'BEGIN:VEVENT',
    // The same id every time, so a changed interview replaces the old one.
    `UID:${id}@jawab-aya`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeText(`Interview: ${role}, ${companyName}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
