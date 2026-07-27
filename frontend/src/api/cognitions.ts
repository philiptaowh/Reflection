import { apiFetch } from './client';
import type { Cognition } from '../types/api';

export function fetchCognitions(status: string = 'active'): Promise<Cognition[]> {
  return apiFetch<Cognition[]>(`/cognitions?status=${status}`);
}

export function fetchCognition(id: string): Promise<Cognition> {
  return apiFetch<Cognition>(`/cognitions/${id}`);
}

export function createCognition(data: {
  title: string;
  content: string;
  source_text: string;
}, idempotencyKey: string): Promise<Cognition> {
  return apiFetch<Cognition>('/cognitions', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(data),
  });
}

export function updateCognition(
  id: string,
  data: { title?: string; content?: string; source_text?: string },
): Promise<Cognition> {
  return apiFetch<Cognition>(`/cognitions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function abandonCognition(id: string, reason: string): Promise<Cognition> {
  return apiFetch<Cognition>(`/cognitions/${id}/abandon`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function restoreCognition(id: string, reason: string): Promise<Cognition> {
  return apiFetch<Cognition>(`/cognitions/${id}/restore`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function fetchCognitionLogs(id: string): Promise<unknown[]> {
  return apiFetch<unknown[]>(`/cognitions/${id}/logs`);
}
