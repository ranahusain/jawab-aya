import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Company, Score } from './companies'

export type PendingCompany = Company & { website: string | null; suggestedOn: string; similar: Company | null }

export type ListedTwice = Company & { website: string | null; state: Score['state'] }

export type Report = {
  id: number
  reason: 'details_wrong' | 'score_wrong' | 'listed_twice' | 'works_here' | 'many_entries'
  message: string | null
  // Only for many_entries, which the database reports by itself.
  entries: number | null
  sentOn: string
  company: Company & { website: string | null; paused: boolean }
}

// What a student told an admin in person. The code stands for one person.
export type CollectedRecord = {
  id: number
  companyName: string
  city: string | null
  personCode: string
  dateApplied: string
  repliedOn: string | null
  type: 'job' | 'internship' | null
  pay: 'paid' | 'unpaid' | 'not_sure' | null
}

export type AdminAction = {
  id: number
  action: string
  companyName: string | null
  otherName: string | null
  doneOn: string
}

export type AdminPageData = {
  pending: PendingCompany[]
  duplicates: [ListedTwice, ListedTwice][]
  reports: Report[]
  records: CollectedRecord[]
  actions: AdminAction[]
}

export function useIsAdmin() {
  return useQuery({
    queryKey: ['is-admin'],
    queryFn: ({ signal }) => api<{ isAdmin: boolean }>('/me/admin', { signal }),
    select: (answer) => answer.isAdmin,
    staleTime: 5 * 60 * 1000,
  })
}

export function useAdminPage() {
  return useQuery({
    queryKey: ['admin'],
    queryFn: ({ signal }) => api<AdminPageData>('/admin', { signal }),
  })
}

export function useHistory(companyIds: string[]) {
  return useQuery({
    queryKey: ['admin', 'history', companyIds],
    queryFn: ({ signal }) =>
      api<{ history: AdminAction[] }>(`/admin/history?companies=${companyIds.join(',')}`, { signal }),
    select: (answer) => answer.history,
    enabled: companyIds.length > 0,
  })
}

export type AdminRequest = { method?: 'POST' | 'PUT' | 'DELETE'; path: string; body?: object }

// Every admin button uses this. A change can show up on any page.
export function useAdminRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ method = 'POST', path, body }: AdminRequest) => api(`/admin${path}`, { method, body }),
    onSettled: () =>
      Promise.all(
        ['admin', 'applications', 'companies'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  })
}
