import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchLogs,
  fetchLog,
  createLog,
  updateLog,
  deleteLog,
} from '../api/logs';

export function useLogs(cognitionId?: string) {
  return useQuery({
    queryKey: ['logs', { cognitionId }],
    queryFn: () => fetchLogs(cognitionId),
  });
}

export function useLog(id: string | null) {
  return useQuery({
    queryKey: ['logs', id],
    queryFn: () => fetchLog(id!),
    enabled: !!id,
  });
}

export function useCreateLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ data, idempotencyKey }: { data: Parameters<typeof createLog>[0]; idempotencyKey: string }) =>
      createLog(data, idempotencyKey),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['logs'] });
      qc.invalidateQueries({ queryKey: ['cognitions'] });
      qc.invalidateQueries({ queryKey: ['cognition-logs'] });
    },
  });
}

export function useUpdateLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: {
      id: string;
      situation?: string;
      analysis?: string;
      result?: string;
      experience?: string | null;
    }) => updateLog(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['logs'] });
      qc.invalidateQueries({ queryKey: ['cognitions'] });
      qc.invalidateQueries({ queryKey: ['cognition-logs'] });
    },
  });
}

export function useDeleteLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteLog,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['logs'] });
      qc.invalidateQueries({ queryKey: ['cognitions'] });
      qc.invalidateQueries({ queryKey: ['cognition-logs'] });
    },
  });
}
