import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import type { Source } from '../lib/sources'
import type { Status } from '../lib/status'
import { api, download } from './client'

export type JobType = 'job' | 'internship'
export type Pay = 'paid' | 'unpaid' | 'not_sure'

// One row in the list.
export type ListedApplication = {
  id: string
  companyName: string
  role: string
  dateApplied: string
  source: Source | null
  status: Status
  // The day of the current status.
  statusOn: string
  interviewAt: string | null
}

// Everything about one application.
export type Application = {
  id: string
  companyId: string
  companyName: string
  role: string
  dateApplied: string
  type: JobType | null
  source: Source | null
  pay: Pay | null
  monthlyAmount: number | null
  jobLink: string | null
  jobDescription: string | null
  cvLabel: string | null
  contact: string | null
  notes: string | null
  status: Status
  interviewAt: string | null
  // Set when the user said "Not yet". Otherwise it follows the reminder days.
  askAgainOn: string | null
  timeline: { id: number; status: Status; date: string }[]
}

export type Repeat = Pick<Application, 'id' | 'role' | 'companyName' | 'dateApplied'>

export type ApplicationValues = {
  companyId?: string
  companyName: string
  role: string
  dateApplied: string
  type?: JobType
  source?: Source
  pay?: Pay
  monthlyAmount?: number
  jobLink: string
  jobDescription: string
  cvLabel: string
  contact: string
  notes: string
  saveAnyway?: boolean
}

export type StatusUpdate = {
  status: Status
  happenedOn?: string
  // null clears the time. Leaving it out keeps the old one.
  interviewAt?: string | null
}

export type ListFilters = {
  search?: string
  status?: string
  source?: string
  date?: string
  sort?: string
}

// Home and the lists show totals, so they change with every application.
function refreshLists(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['applications', 'list'] })
  void queryClient.invalidateQueries({ queryKey: ['applications', 'home'] })
  void queryClient.invalidateQueries({ queryKey: ['applications', 'companies'] })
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

export function useSaveStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, update }: { id: string; update: StatusUpdate }) =>
      api<{ eventId: number | null; status: Status }>(`/applications/${id}/status`, {
        method: 'POST',
        body: update,
      }),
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

// Adds a new application, or changes the one with this id.
export function useSaveApplication(id?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: ApplicationValues) =>
      id
        ? api<Answer>(`/applications/${id}`, { method: 'PUT', body: values })
        : api<Answer>('/applications', { method: 'POST', body: values }),
    onSuccess: (answer) => {
      queryClient.setQueryData<Answer>(['applications', answer.application.id], answer)
      // Lists and totals are out of date now.
      refreshLists(queryClient)
    },
  })
}

export function useDeleteApplication(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api(`/applications/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      refreshLists(queryClient)
    },
  })
}

export function useCalendarFile(id: string) {
  return useMutation({ mutationFn: () => download(`/applications/${id}/calendar`, 'interview.ics') })
}
