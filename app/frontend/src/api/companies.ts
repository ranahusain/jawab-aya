import { keepPreviousData, useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import type { Application } from './applications'
import { api } from './client'

export type Company = { id: string; name: string; city: string | null }

export type Score = {
  // Locked: fewer than 5 students. Paused: an admin is checking it.
  // Unlisted: a new company that only this user can see. Rejected: it stays so.
  state: 'open' | 'locked' | 'paused' | 'unlisted' | 'rejected'
  students: number | null
  replied: number | null
  // Empty when only one or two students got a reply.
  medianDays: number | null
  internshipsPaid: number | null
  internshipsTotal: number | null
}

export type ListedCompany = Company & { applied: boolean; score: Score }

export type CompanyPage = Company & {
  website: string | null
  refreshedOn: string | null
  score: Score
  // The user's own latest application there.
  own: Pick<Application, 'id' | 'role' | 'status' | 'dateApplied'> | null
}

export type CompanyFilters = { search?: string; city?: string; paid?: string; scored?: string; sort?: string }

type ListPage = { companies: ListedCompany[]; total: number; nextPage?: number }

export function useCompanySearch(text: string) {
  return useQuery({
    queryKey: ['companies', 'search', text],
    queryFn: ({ signal }) =>
      api<{ companies: Company[] }>(`/companies/search?q=${encodeURIComponent(text)}`, { signal }),
    select: (answer) => answer.companies,
    enabled: text.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  })
}

// These two also show the user's own applications, so their keys start with
// "applications" and they load again after every change there.
export function useCompanies(filters: CompanyFilters) {
  return useInfiniteQuery({
    queryKey: ['applications', 'companies', filters],
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams({ ...filters, page: String(pageParam) })
      return api<ListPage>(`/companies?${query}`, { signal })
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextPage,
    placeholderData: keepPreviousData,
  })
}

export function useCompany(id: string) {
  return useQuery({
    queryKey: ['applications', 'companies', id],
    queryFn: ({ signal }) => api<{ company: CompanyPage }>(`/companies/${encodeURIComponent(id)}`, { signal }),
    select: (answer) => answer.company,
  })
}

// An admin gets one more, "many_entries", from the database itself.
export type ReportReason = 'details_wrong' | 'score_wrong' | 'listed_twice' | 'works_here'

export function useSendReport(id: string) {
  return useMutation({
    mutationFn: (report: { reason: ReportReason; message: string }) =>
      api(`/companies/${id}/reports`, { method: 'POST', body: report }),
  })
}

export function useCities() {
  return useQuery({
    queryKey: ['companies', 'cities'],
    queryFn: ({ signal }) => api<{ cities: string[] }>('/companies/cities', { signal }),
    select: (answer) => answer.cities,
    staleTime: 60 * 60 * 1000,
  })
}
