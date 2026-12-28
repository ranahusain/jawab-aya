export const maxNameLength = 50

export function getNameProblem(name: string) {
  return /\p{L}/u.test(name) ? undefined : 'Enter a name with at least one letter'
}
