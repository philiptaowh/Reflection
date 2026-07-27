import { apiFetch } from './client';
import type { ReflectionLog } from '../types/api';

export function fetchLogs(cognitionId?: string): Promise<ReflectionLog[]> {
  const query = cognitionId ? `?cognition_id=${cognitionId}` : '';
  return apiFetch<ReflectionLog[]>(`/logs${query}`);
}

export function fetchLog(id: string): Promise<ReflectionLog> {
  return apiFetch<ReflectionLog>(`/logs/${id}`);
}

export function createLog(data: {
  cognition_id?: string | null;
  situation: string;
  analysis: string;
  result: string;
  experience?: string | null;
  cognition_title?: string | null;
}, idempotencyKey: string): Promise<ReflectionLog> {
  return apiFetch<ReflectionLog>('/logs', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(data),
  });
}

export function updateLog(
  id: string,
  data: { situation?: string; analysis?: string; result?: string; experience?: string | null },
): Promise<ReflectionLog> {
  return apiFetch<ReflectionLog>(`/logs/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteLog(id: string): Promise<void> {
  return apiFetch<void>(`/logs/${id}`, { method: 'DELETE' });
}
