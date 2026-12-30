import type { ListedCompany, Score } from '../api/companies'

const open = (replied: number, students: number, medianDays: number | null, paid?: [number, number]): Score => ({
  state: 'open',
  students,
  replied,
  medianDays,
  internshipsPaid: paid?.[0] ?? null,
  internshipsTotal: paid?.[1] ?? null,
})
const locked = (students: number): Score => ({
  state: 'locked',
  students,
  replied: null,
  medianDays: null,
  internshipsPaid: null,
  internshipsTotal: null,
})

// Made-up companies and scores. The first seven are also in the sample
// applications, with the same ids.
export const sampleCompanies: Omit<ListedCompany, 'applied'>[] = [
  { id: 'company-1', name: 'Sunrise Studio', city: 'Lahore', score: locked(1) },
  { id: 'company-2', name: 'Test Labs', city: 'Lahore', score: locked(4) },
  { id: 'company-3', name: 'Example Tech', city: 'Lahore', score: open(4, 10, 12, [3, 5]) },
  { id: 'company-4', name: 'Sample Soft', city: 'Karachi', score: locked(2) },
  { id: 'company-5', name: 'Placeholder Apps', city: 'Islamabad', score: open(5, 8, 9) },
  { id: 'company-6', name: 'Demo Digital', city: 'Karachi', score: open(9, 12, 6, [6, 7]) },
  { id: 'company-7', name: 'Placeholder Systems', city: 'Islamabad', score: open(2, 9, null) },
  { id: 'company-8', name: 'Example Company', city: 'Karachi', score: open(7, 11, 14, [2, 6]) },
  { id: 'company-9', name: 'Sample Studio', city: 'Islamabad', score: locked(0) },
]
