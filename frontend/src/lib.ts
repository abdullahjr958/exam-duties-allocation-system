import type { Duty } from './types';
export type Filters = { search?: string; staff?: string; date?: string; room?: string };
export function pakistanInputToIso(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Enter a valid date and time.');
  const iso = `${value}:00+05:00`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || toPakistanInput(iso) !== value) throw new Error('Enter a valid date and time.');
  return iso;
}
export function toPakistanInput(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() + 5 * 3600000).toISOString().slice(0, 16);
}
export const pakistanDate = (value: string) => toPakistanInput(value).slice(0, 10);
export const dateLabel = (value: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
export const timeLabel = (value: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value));
export const durationHours = (duty: Duty) => (Date.parse(duty.endsAt) - Date.parse(duty.startsAt)) / 3600000;
export const hoursLabel = (hours: number) => Number(hours.toFixed(2)).toLocaleString('en-GB');
export function filterDuties(duties: Duty[], filters: Filters): Duty[] {
  return duties.filter(d => (!filters.staff || (filters.staff === 'vacant' ? !d.staffId : d.staffId === filters.staff))
    && (!filters.room || d.roomName === filters.room)
    && (!filters.date || pakistanDate(d.startsAt) === filters.date)
    && (!filters.search || `${d.courseCode} ${d.courseName} ${d.staffName ?? ''} ${d.staffCode ?? ''} ${d.roomName}`.toLowerCase().includes(filters.search.toLowerCase().trim())));
}
export function summarize(duties: Duty[]) {
  const assigned = duties.filter(d => d.staffId);
  return { total: duties.length, assigned: assigned.length, vacancies: duties.length - assigned.length, hours: assigned.reduce((sum, d) => sum + durationHours(d), 0) };
}
export function exportUrl(versionId: string, format: 'csv' | 'pdf', filters: Filters): string {
  const query = new URLSearchParams({ format });
  if (filters.staff) query.set('staffId', filters.staff);
  if (filters.date) query.set('date', filters.date);
  if (filters.room) query.set('roomName', filters.room);
  return `/api/rosters/versions/${encodeURIComponent(versionId)}/export?${query}`;
}
