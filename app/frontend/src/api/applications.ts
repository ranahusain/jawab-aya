import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { Source } from '../lib/sources'
import type { Status } from '../lib/status'
import { api } from './client'

export type Application = {
  id: string
  role: string
  dateApplied: string
  status: Status
  companyName: string
  companyCity: string | null
}

export type Repeat = Pick<Application, 'id' | 'role' | 'companyName' | 'dateApplied'>

export type NewApplication = {
  companyId?: string
  companyName: string
  role: string
  dateApplied: string
  type?: 'job' | 'internship'
  source?: Source
  pay?: 'paid' | 'unpaid' | 'not_sure'
  monthlyAmount?: number
  jobLink: string
  jobDescription: string
  cvLabel: string
  contact: string
  notes: string
  saveAnyway: boolean
}

export type ListedApplication = Application & {
  source: Source | null
  // The day of the current status.
  statusOn: string
  interviewAt: string | null
}

// The names match the address of the page, such as ?status=applied.
export type ListFilters = {
  search?: string
  status?: string
  source?: string
  date?: string
  sort?: string
}

type Answer = { application: Application }
type ListPage = { applications: ListedApplication[]; total: number; nextPage?: number }

export function useApplications(filters: ListFilters) {
  return useInfiniteQuery({
    queryKey: ['applications', 'list', filters],
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams({ ...filters, page: String(pageParam) })
      return api<ListPage>(`/applications?${query}`, { signal })
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextPage,
    // Keeps the old list on the screen while the user types.
    placeholderData: keepPreviousData,
  })
}

export function useChangeStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: Status }) =>
      api<{ eventId: number }>(`/applications/${id}/status`, { method: 'POST', body: { status } }),
    // Not waited for, so the message shows at once.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
    },
  })
}

export function useUndoStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, eventId }: { id: string; eventId: number }) =>
      api<{ status: Status }>(`/applications/${id}/undo`, { method: 'POST', body: { eventId } }),
    // Not waited for, so the message shows at once.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
    },
  })
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: ['applications', id],
    queryFn: ({ signal }) => api<Answer>(`/applications/${encodeURIComponent(id)}`, { signal }),
    select: (answer) => answer.application,
  })
}

export function useAddApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (application: NewApplication) =>
      api<Answer>('/applications', { method: 'POST', body: application }),
    onSuccess: async (answer) => {
      // Lists and totals are out of date now.
      await queryClient.invalidateQueries({ queryKey: ['applications'] })
      queryClient.setQueryData<Answer>(['applications', answer.application.id], answer)
    },
  })
}
