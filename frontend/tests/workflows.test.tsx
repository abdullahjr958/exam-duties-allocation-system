// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StaffPage } from '../src/pages/StaffPage';
import { ExamsPage } from '../src/pages/ExamsPage';
import { DraftPage } from '../src/pages/DraftPage';
import { App } from '../src/App';
import { PublishedPage } from '../src/pages/PublishedPage';
import { RoomsPage } from '../src/pages/RoomsPage';
import type { Draft, Duty } from '../src/types';

const assigned: Duty = { id: 'd1', requirementId: 'r1', slot: 1, staffId: 's1', staffName: 'Ayesha Khan', staffCode: 'S01', courseCode: 'CS101', courseName: 'Programming', roomName: 'Hall A', startsAt: '2027-01-05T04:00:00.000Z', endsAt: '2027-01-05T06:00:00.000Z', vacancyReasons: [] };
const draft: Draft = { id: 'current', revision: 3, sourceVersionId: null, published: false, stale: false, assignments: [{ ...assigned, staffId: null, staffName: null, staffCode: null, vacancyReasons: ['No availability'] }], workloads: [] };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function setup(element: React.ReactNode, data: Record<string, unknown> = {}, path = '/') {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    const endpoint = url.replace('/api', '');
    if (options?.method && options.method !== 'GET') { writes.push({ path: endpoint, body: JSON.parse(options.body as string) }); return new Response(JSON.stringify({ data: endpoint === '/rosters/publish' ? { id: 'v1', version: 1 } : draft })); }
    return new Response(JSON.stringify({ data: data[endpoint] ?? (endpoint === '/rosters/draft' || endpoint === '/rosters/latest' ? null : []) }));
  }));
  render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{element}</QueryClientProvider></MemoryRouter>);
  return writes;
}
it('creates a staff login with explicit numeric workload caps', async () => {
  const writes = setup(<StaffPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add staff' }));
  const dialog = within(screen.getByRole('dialog'));
  for (const [label, value] of [['Staff code', 'S01'], ['Full name', 'Ayesha Khan'], ['Email address', 'ayesha@example.edu'], ['Username', 'ayesha'], ['Initial password', 'securePass123']]) await userEvent.type(dialog.getByLabelText(label), value);
  await userEvent.click(dialog.getByRole('button', { name: 'Create staff account' }));
  await waitFor(() => expect(writes).toContainEqual({ path: '/staff', body: { staffCode: 'S01', name: 'Ayesha Khan', email: 'ayesha@example.edu', maxDuties: 10, maxHours: null, username: 'ayesha', password: 'securePass123' } }));
});
it('saves availability using explicit Pakistan timezone instants', async () => {
  const staff = { id: 's1', staffCode: 'S01', name: 'Ayesha Khan', email: 'ayesha@example.edu', active: true, maxDuties: 10, maxHours: null, availability: [] };
  const writes = setup(<StaffPage />, { '/staff': [staff] });
  await userEvent.click(await screen.findByRole('button', { name: 'Availability for Ayesha Khan' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add window' }));
  await userEvent.type(screen.getByLabelText('Window 1 start'), '2027-01-05T09:00');
  await userEvent.type(screen.getByLabelText('Window 1 end'), '2027-01-05T12:00');
  await userEvent.click(screen.getByRole('button', { name: 'Save availability' }));
  await waitFor(() => expect(writes).toContainEqual({ path: '/staff/s1/availability', body: { windows: [{ startsAt: '2027-01-05T09:00:00+05:00', endsAt: '2027-01-05T12:00:00+05:00' }] } }));
});
it('requires a positive exam duration before sending a session', async () => {
  const writes = setup(<ExamsPage />, { '/rooms': [{ id: 'room1', name: 'Hall A', description: '' }] });
  await userEvent.click(await screen.findByRole('button', { name: 'Add exam' }));
  await userEvent.type(screen.getByLabelText('Course code'), 'CS101');
  await userEvent.type(screen.getByLabelText('Course name'), 'Programming');
  await userEvent.type(screen.getByLabelText('Exam start · PKT'), '2027-01-05T12:00');
  await userEvent.type(screen.getByLabelText('Exam end · PKT'), '2027-01-05T09:00');
  await userEvent.selectOptions(screen.getByLabelText('Room 1'), 'room1');
  await userEvent.click(screen.getByRole('button', { name: 'Create exam' }));
  expect(await screen.findByText('End must be after start.')).toBeInTheDocument();
  expect(writes).toHaveLength(0);
});
it('asks before replacing an existing draft and sends its revision', async () => {
  const writes = setup(<DraftPage />, { '/rosters/draft': draft });
  await userEvent.click(await screen.findByRole('button', { name: 'Generate draft' }));
  expect(writes).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Replace draft' }));
  await waitFor(() => expect(writes).toContainEqual({ path: '/rosters/generate', body: { expectedRevision: 3, confirmReplace: true } }));
});
it('requires vacancy confirmation and a revision reason before publishing', async () => {
  const writes = setup(<DraftPage />, { '/rosters/draft': { ...draft, sourceVersionId: 'v1' } });
  await userEvent.click(await screen.findByRole('button', { name: 'Publish roster' }));
  const publish = screen.getByRole('button', { name: 'Confirm publication' });
  expect(publish).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Reason for revision'), 'Staff availability updated');
  expect(publish).toBeDisabled();
  await userEvent.click(screen.getByLabelText(/I confirm publication with 1 vacant position/));
  await userEvent.click(publish);
  await waitFor(() => expect(writes).toContainEqual({ path: '/rosters/publish', body: { expectedRevision: 3, confirmVacancies: true, reason: 'Staff availability updated' } }));
});
it('prevents publication and assignment from a stale draft', async () => {
  setup(<DraftPage />, { '/rosters/draft': { ...draft, stale: true } });
  expect(await screen.findByRole('button', { name: 'Publish roster' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
  expect(screen.getByText(/Inputs have changed/)).toBeInTheDocument();
});
it('redirects staff away from coordinator routes and hides coordinator navigation', async () => {
  setup(<App />, { '/auth/me': { id: 'u1', username: 'ayesha', role: 'STAFF', staffId: 's1' } }, '/staff');
  expect(await screen.findByRole('heading', { name: 'My duties' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Staff' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Add staff' })).not.toBeInTheDocument();
});
it('shows the publication audit actor and links CSV/PDF to the selected snapshot', async () => {
  const publication = { id: 'v1', version: 1, publishedAt: '2027-01-04T08:00:00Z', publishedBy: 'coordinator', reason: 'Initial publication', vacancyCount: 0, dutyCount: 1, assignments: [assigned], workloads: [] };
  setup(<PublishedPage />, { '/rosters/latest': publication, '/rosters/versions': [publication], '/audit': [{ id: 'a1', actorId: 'u1', actorUsername: 'coordinator', action: 'ROSTER_PUBLISHED', versionId: 'v1', createdAt: '2027-01-04T08:00:00Z', details: { changedStaffIds: ['s1'], changes: [] } }] });
  expect(await screen.findByRole('heading', { name: 'Publication audit' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'CSV' })).toHaveAttribute('href', '/api/rosters/versions/v1/export?format=csv');
  expect(screen.getByRole('link', { name: 'PDF' })).toHaveAttribute('href', '/api/rosters/versions/v1/export?format=pdf');
  expect(await screen.findByRole('cell', { name: 'coordinator' })).toBeInTheDocument();
});
it('edits a room through its retained identifier', async () => {
  const writes = setup(<RoomsPage />, { '/rooms': [{ id: 'room1', name: 'Hall A', description: 'First floor' }] });
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Hall A' }));
  const name = screen.getByLabelText('Room name');
  await userEvent.clear(name); await userEvent.type(name, 'Main Hall');
  await userEvent.click(screen.getByRole('button', { name: 'Save room' }));
  await waitFor(() => expect(writes).toContainEqual({ path: '/rooms/room1', body: { name: 'Main Hall', description: 'First floor' } }));
});
it('explicitly vacates a draft assignment after confirmation', async () => {
  const writes = setup(<DraftPage />, { '/rosters/draft': { ...draft, assignments: [assigned] }, '/staff': [{ id: 's1', staffCode: 'S01', name: 'Ayesha Khan', email: 'ayesha@example.edu', active: true, maxDuties: 10, maxHours: null, availability: [] }] });
  await userEvent.click(await screen.findByRole('button', { name: 'Replace' }));
  await userEvent.selectOptions(await screen.findByLabelText('Invigilator'), '');
  expect(writes).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm vacancy' }));
  await waitFor(() => expect(writes).toContainEqual({ path: '/rosters/assignments/d1', body: { staffId: null, expectedRevision: 3 } }));
});

it('offers revision instead of editing an already published draft', async () => {
  setup(<DraftPage />, { '/rosters/draft': { ...draft, published: true, assignments: [assigned] } });
  expect(await screen.findByRole('link', { name: 'Revise latest publication' })).toHaveAttribute('href', '/published');
  expect(screen.getByRole('button', { name: 'Publish roster' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Replace' })).toBeDisabled();
});
it('shows metadata updates and removed duties in the publication audit', async () => {
  const before = { ...assigned };
  const after = { ...assigned, startsAt: '2027-01-05T04:30:00Z' };
  const publication = { id: 'v1', version: 1, publishedAt: '2027-01-04T08:00:00Z', publishedBy: 'coordinator', reason: 'Schedule revised', vacancyCount: 0, dutyCount: 1, assignments: [assigned], workloads: [] };
  setup(<PublishedPage />, { '/rosters/latest': publication, '/rosters/versions': [publication], '/audit': [{ id: 'audit', actorId: 'u', actorUsername: 'coordinator', action: 'ROSTER_REVISED', versionId: 'v1', createdAt: publication.publishedAt, details: { changes: [{ requirementId: 'r1', slot: 1, type: 'UPDATED', previousStaffId: 's1', staffId: 's1', before, after }, { requirementId: 'r2', slot: 1, type: 'REMOVED', previousStaffId: 's1', staffId: null, before: { ...assigned, roomName: 'Removed Hall' }, after: null }] } }] });
  expect(await screen.findByText('2 duty changes')).toBeInTheDocument();
  expect(screen.getByText(/Removed Hall/)).toBeInTheDocument();
  expect(screen.getByText(/09:30/)).toBeInTheDocument();
});
