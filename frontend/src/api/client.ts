const BASE_URL = '/api/v1';
const DEFAULT_TIMEOUT_MS = 15_000;

export type ErrorKind = 'validation' | 'conflict' | 'server' | 'network' | 'response';

export class ApiError extends Error {
  code: number;
  httpStatus: number;
  requestId: string | null;
  kind: ErrorKind;

  constructor(code: number, message: string, httpStatus: number, requestId: string | null, kind: ErrorKind) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.requestId = requestId;
    this.kind = kind;
  }
}

function classify(status: number): ErrorKind {
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  if (status >= 500) return 'server';
  return 'response';
}

export function errorTranslationKey(error: unknown): string {
  if (!(error instanceof ApiError)) return 'toast.error.network';
  return `toast.error.${error.kind}`;
}

export async function apiFetch<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options?.headers },
      signal: options?.signal ?? controller.signal,
    });
  } catch (error) {
    const message = error instanceof DOMException && error.name === 'AbortError'
      ? 'Request timed out'
      : 'Network request failed';
    const wrapped = new ApiError(0, message, 0, null, 'network');
    console.error('[api]', wrapped);
    void reportClientError({ kind: 'api', message: wrapped.message });
    throw wrapped;
  } finally {
    window.clearTimeout(timeout);
  }

  const requestId = res.headers.get('X-Request-ID');
  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const error = new ApiError(50001, 'Server returned a non-JSON response', res.status, requestId, 'response');
    console.error('[api]', error);
    void reportClientError({ kind: 'api', message: error.message, request_id: requestId });
    throw error;
  }

  let body: { code?: number; message?: string; data?: T; request_id?: string };
  try {
    body = await res.json();
  } catch {
    throw new ApiError(50002, 'Server returned invalid JSON', res.status, requestId, 'response');
  }

  if (!res.ok || body.code !== 0) {
    const error = new ApiError(
      body.code ?? res.status,
      body.message ?? `HTTP ${res.status}`,
      res.status,
      body.request_id ?? requestId,
      classify(res.status),
    );
    console.error('[api]', error);
    void reportClientError({ kind: 'api', message: `${error.code}: ${error.message}`, request_id: error.requestId });
    throw error;
  }
  return body.data as T;
}

type ClientErrorPayload = {
  kind: 'api' | 'runtime' | 'promise' | 'render';
  message: string;
  stack?: string | null;
  request_id?: string | null;
};

let reporting = false;
export async function reportClientError(payload: ClientErrorPayload): Promise<void> {
  if (reporting) return;
  reporting = true;
  try {
    await fetch(`${BASE_URL}/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level: 'error', kind: payload.kind,
        message: payload.message.slice(0, 500),
        stack: payload.stack?.slice(0, 4000) || null,
        request_id: payload.request_id || null,
        url: window.location.origin + window.location.pathname,
        timestamp: new Date().toISOString(),
      }),
    });
  } catch {
    // Reporting must never recursively report or break the UI.
  } finally {
    reporting = false;
  }
}
