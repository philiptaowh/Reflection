import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchCognitions,
  fetchCognition,
  fetchCognitionLogs,
  createCognition,
  updateCognition,
  abandonCognition,
  restoreCognition,
} from '../api/cognitions';
import type { ReflectionLog } from '../types/api';

export function useCognitions(status: string = 'active') {
  return useQuery({
    queryKey: ['cognitions', { status }],
    queryFn: () => fetchCognitions(status),
  });
}

export function useCognition(id: string | null) {
  return useQuery({
    queryKey: ['cognitions', id],
    queryFn: () => fetchCognition(id!),
    enabled: !!id,
  });
}

/**
 * Logs bound to a cognition (used for experience cards in detail view).
 * Phase 6: now part of TanStack Query cache so mutations can invalidate it
 * together with the rest of the cognitive subgraph.
 */
export function useCognitionLogs(id: string | null) {
  return useQuery<ReflectionLog[]>({
    queryKey: ['cognition-logs', id],
    queryFn: () => (id ? fetchCognitionLogs(id) as Promise<ReflectionLog[]> : Promise.resolve([])),
    enabled: !!id,
  });
}

export function useCreateCognition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ data, idempotencyKey }: { data: Parameters<typeof createCognition>[0]; idempotencyKey: string }) =>
      createCognition(data, idempotencyKey),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cognitions'] });
    },
  });
}

export function useUpdateCognition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; title?: string; content?: string; source_text?: string }) =>
      updateCognition(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cognitions'] });
      qc.invalidateQueries({ queryKey: ['cognition-logs'] });
    },
  });
}

export function useAbandonCognition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      abandonCognition(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cognitions'] });
      qc.invalidateQueries({ queryKey: ['cognition-logs'] });
    },
  });
}

export function useRestoreCognition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      restoreCognition(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cognitions'] });
      qc.invalidateQueries({ queryKey: ['cognition-logs'] });
    },
  });
}
