import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Source } from '../lib/sources'
import type { Application, ListedApplication } from './applications'
import { api } from './client'

// An application that has been quiet for the user's reminder days.
export type Question = Pick<Application, 'id' | 'companyName' | 'role' | 'dateApplied' | 'source'>

export type Home = {
  totals: { sent: number; replies: number; interviews: number; waiting: number }
  // Most applications first.
  sources: { source: Source; sent: number; replies: number }[]
  nextInterview: { id: string; companyName: string; role: string; interviewAt: string } | null
  // The longest wait, and how many there are in all.
  question: Question | null
  questionCount: number
  latest: ListedApplication[]
}

export function useHome() {
  return useQuery({
    queryKey: ['applications', 'home'],
    queryFn: ({ signal }) => api<Home>('/home', { signal }),
  })
}

export function useNotYet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      api<{ askAgainOn: string }>(`/applications/${id}/not-yet`, { method: 'POST' }),
    // Not waited for, so the message shows at once.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
    },
  })
}
