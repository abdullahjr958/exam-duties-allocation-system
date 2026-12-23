// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginPage } from '../src/pages/LoginPage';
import { RosterView } from '../src/components/RosterView';
import { AuthProvider } from '../src/auth';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function wrap(children: React.ReactNode) {
  return render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><AuthProvider>{children}</AuthProvider></QueryClientProvider></MemoryRouter>);
}
it('shows failed login and retains the accessible form for retry', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: url.endsWith('/me') ? 'Please sign in' : 'Incorrect username or password' } }), { status: 401 })));
  wrap(<LoginPage />);
  await userEvent.type(screen.getByLabelText('Username'), 'coordinator');
  await userEvent.type(screen.getByLabelText('Password'), 'incorrect123');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect username or password');
  expect(screen.getByLabelText('Username')).toHaveValue('coordinator');
});
it('shows vacancies and updates visible totals when a room filter changes', async () => {
  const assignments = [
    { id: '1', requirementId: 'r', slot: 1, staffId: 's', staffName: 'Ayesha', staffCode: 'S1', courseCode: 'CS101', courseName: 'Programming', roomName: 'Hall A', startsAt: '2027-01-05T04:00:00Z', endsAt: '2027-01-05T06:00:00Z', vacancyReasons: [] },
    { id: '2', requirementId: 'r2', slot: 1, staffId: null, staffName: null, staffCode: null, courseCode: 'MA101', courseName: 'Calculus', roomName: 'Hall B', startsAt: '2027-01-05T04:00:00Z', endsAt: '2027-01-05T06:00:00Z', vacancyReasons: ['No available staff'] },
  ];
  render(<RosterView assignments={assignments} />);
  expect(screen.getByText('No available staff')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Room filter'), 'Hall A');
  expect(screen.queryByText('Calculus')).not.toBeInTheDocument();
  expect(screen.getByTestId('roster-total')).toHaveTextContent('1');
});
