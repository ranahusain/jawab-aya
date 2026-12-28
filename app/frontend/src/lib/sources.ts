// Where the user applied.
export const sourceLabels = {
  linkedin: 'LinkedIn',
  rozee: 'Rozee.pk',
  email: 'Email',
  company_website: 'Company website',
  referral: 'Referral',
  other: 'Other',
} as const

export type Source = keyof typeof sourceLabels
export const sources = Object.keys(sourceLabels) as Source[]
