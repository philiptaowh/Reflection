import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import type { Cognition } from '../types/api';

export function useSearch(keyword: string) {
  return useQuery({
    queryKey: ['search', keyword],
    queryFn: () =>
      apiFetch<{ cognitions: Cognition[] }>(`/search?q=${encodeURIComponent(keyword)}&scope=cognitions`),
    enabled: keyword.trim().length > 0,
  });
}
