// A timeline always has at least the day of applying.
export function lastOf<Item>(items: Item[]): Item {
  const last = items[items.length - 1]
  if (last === undefined) throw new Error('This list is empty')
  return last
}
