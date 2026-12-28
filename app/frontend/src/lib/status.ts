// The order is the same as in the "Update status" list.
export const statusLabels = {
  applied: 'Applied',
  replied: 'Replied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  no_reply: 'No reply',
  withdrawn: 'Withdrawn',
} as const

export type Status = keyof typeof statusLabels
export const statuses = Object.keys(statusLabels) as Status[]
