import { afterEach, expect, it, vi } from 'vitest';
import { api, ApiError } from '../src/api';

afterEach(() => vi.unstubAllGlobals());
it('unwraps JSON and supplies cookies and CSRF header on writes', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { id: 'u1' } }), { status: 200 }));
  vi.stubGlobal('fetch', fetcher);
  expect(await api('/auth/login', { method: 'POST', body: { username: 'person', password: 'password123' } })).toEqual({ id: 'u1' });
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toBe('/api/auth/login');
  expect(options.credentials).toBe('include');
  expect(options.headers['X-Requested-With']).toBe('ExamDuties');
  expect(JSON.parse(options.body)).toEqual({ username: 'person', password: 'password123' });
});
it('preserves conflict codes and meaningful eligibility reasons', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'INELIGIBLE', message: 'Staff unavailable', fields: { reasons: ['Outside availability'] } } }), { status: 422 })));
  await expect(api('/rosters/assignments/d1', { method: 'PUT', body: {} })).rejects.toMatchObject({ code: 'INELIGIBLE', status: 422, message: expect.stringContaining('Staff unavailable') });
  expect(ApiError).toBeDefined();
});
