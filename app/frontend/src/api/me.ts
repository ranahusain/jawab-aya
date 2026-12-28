import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '../auth/SessionProvider'
import { today } from '../lib/dates'
import { api, download } from './client'

export type Profile = { displayName: string; reminderDays: number; consentedAt: string }

// The profile is empty until the user has finished setup.
export type Me = { profile: Profile | null }

function useMeKey() {
  const { session } = useSession()
  return ['me', session?.user.id] as const
}

export function useMe() {
  const queryKey = useMeKey()
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => api<Me>('/me', { signal }),
    enabled: queryKey[1] !== undefined,
    staleTime: 5 * 60 * 1000,
  })
}

export function useSaveConsent() {
  const queryKey = useMeKey()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (consent: { displayName: string; understood: boolean }) =>
      api<Me>('/me/consent', { method: 'POST', body: consent }),
    onSuccess: (me) => queryClient.setQueryData<Me>(queryKey, me),
  })
}

export type ProfileChanges = { displayName?: string; reminderDays?: number }

export function useSaveProfile() {
  const queryKey = useMeKey()
  const queryClient = useQueryClient()
  return useMutation({
    // One after the other, so the last choice wins.
    scope: { id: 'profile' },
    mutationFn: (changes: ProfileChanges) => api<Me>('/me', { method: 'PATCH', body: changes }),
    onSuccess: (me, changes) => {
      queryClient.setQueryData<Me>(queryKey, me)
      // Home asks "Jawab aya?" on other days now.
      if (changes.reminderDays) void queryClient.invalidateQueries({ queryKey: ['applications'] })
    },
  })
}

export function useDownloadList() {
  return useMutation({ mutationFn: () => download('/me/export', `jawab-aya-${today()}.csv`) })
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: () => api('/me', { method: 'DELETE', body: { confirm: 'DELETE' } }),
  })
}
