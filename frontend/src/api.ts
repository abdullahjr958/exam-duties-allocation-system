import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: unknown) { super(message); this.name = 'ApiError'; }
}
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, credentials: 'include', headers: {
      Accept: 'application/json', ...(method !== 'GET' ? { 'Content-Type': 'application/json', 'X-Requested-With': 'ExamDuties' } : {}),
    }, ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}) });
  } catch { throw new ApiError(0, 'NETWORK', 'Unable to reach the server. Check your connection and try again.'); }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/') && typeof window !== 'undefined') window.dispatchEvent(new Event('auth:expired'));
    throw new ApiError(response.status, body?.error?.code ?? 'REQUEST_FAILED', body?.error?.message ?? `Request failed (${response.status}). Please try again.`, body?.error?.fields);
  }
  if (!body || !('data' in body)) throw new ApiError(response.status, 'INVALID_RESPONSE', 'The server returned an unexpected response. Please try again.');
  return body.data as T;
}
export function useApi<T>(path: string, enabled = true) {
  return useQuery<T>({ queryKey: [path], queryFn: () => api<T>(path), enabled });
}
export function useWrite<T, V>(mutationFn: (variables: V) => Promise<T>, onSuccess?: (data: T) => void) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: data => { void client.invalidateQueries({ predicate: q => q.queryKey[0] !== '/auth/me' }); onSuccess?.(data); }, onError: error => {
    if (error instanceof ApiError && ['STALE_DRAFT', 'STALE_INPUTS'].includes(error.code)) void client.invalidateQueries({ queryKey: ['/rosters/draft'] });
  } });
}
