import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'

export type Company = { id: string; name: string; city: string | null }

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
