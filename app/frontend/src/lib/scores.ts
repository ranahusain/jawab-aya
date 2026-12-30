// A score opens with this many students. The database has the same rule.
export const studentsNeeded = 5

export const countOf = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

export function waitText(days: number) {
  return days === 0 ? 'the same day' : `about ${countOf(days, 'day')}`
}
