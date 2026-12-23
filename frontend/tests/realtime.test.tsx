// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LiveUpdates } from '../src/components/LiveUpdates';
import { useApi } from '../src/api';
const { handlers } = vi.hoisted(() => ({ handlers: {} as Record<string, (payload?: unknown) => void> }));
vi.mock('socket.io-client', () => ({ io: () => ({ on: (name: string, callback: (payload?: unknown) => void) => { handlers[name] = callback; }, disconnect: () => undefined }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); Object.keys(handlers).forEach(key => delete handlers[key]); });
function Schedule() { const query = useApi<{ version: number }>('/rosters/latest'); return <div>Schedule version {query.data?.version}</div>; }
it('refetches on publication and reconnect and lets staff dismiss the update', async () => {
  let current = 1;
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { version: current } }))));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><LiveUpdates /><Schedule /></QueryClientProvider>);
  expect(await screen.findByText('Schedule version 1')).toBeInTheDocument();
  current = 2;
  await act(async () => handlers['roster:published']({ versionId: 'v2', version: 2 }));
  expect(await screen.findByText('Schedule version 2')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Version 2 is published');
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss publication notification' }));
  expect(screen.queryByText('A new roster is available')).not.toBeInTheDocument();
  current = 3;
  await act(async () => handlers.connect());
  expect(await screen.findByText('Schedule version 3')).toBeInTheDocument();
});
