import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
  source?: string
  pay?: 'paid' | 'unpaid' | 'not_sure'
  monthlyAmount?: number
  jobLink: string
  jobDescription: string
  cvLabel: string
  contact: string
  notes: string
  saveAnyway: boolean
}

type Answer = { application: Application }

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
