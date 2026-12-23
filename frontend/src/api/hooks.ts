import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'

export const queryKeys = {
  regions: ['regions'] as const,
  members: ['members'] as const,
  pairings: (month: string) => ['pairings', month] as const,
  history: (month: string) => ['pairings', month, 'history'] as const,
}

export function useRegions() {
  return useQuery({ queryKey: queryKeys.regions, queryFn: api.getRegions, staleTime: Infinity })
}

export function useMembers() {
  return useQuery({ queryKey: queryKeys.members, queryFn: api.getMembers })
}

export function usePairings(month: string) {
  return useQuery({ queryKey: queryKeys.pairings(month), queryFn: () => api.getPairings(month) })
}

export function useGeneratePairings(month: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.generatePairings(month),
    onSuccess: (run) => {
      // The response is the new live run: show it straight away, and refetch the history.
      queryClient.setQueryData(queryKeys.pairings(month), run)
      void queryClient.invalidateQueries({ queryKey: queryKeys.history(month), exact: true })
    },
  })
}
