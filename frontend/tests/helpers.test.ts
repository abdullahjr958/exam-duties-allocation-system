import { describe, expect, it } from 'vitest';
import { pakistanInputToIso, toPakistanInput, filterDuties, summarize, exportUrl } from '../src/lib';
import type { Duty } from '../src/types';

export const duties: Duty[] = [
  { id: 'd1', requirementId: 'r1', slot: 1, staffId: 's1', staffName: 'Ayesha Khan', staffCode: 'S01', courseCode: 'CS101', courseName: 'Programming', roomName: 'Hall A', startsAt: '2027-01-05T04:00:00.000Z', endsAt: '2027-01-05T06:00:00.000Z', vacancyReasons: [] },
  { id: 'd2', requirementId: 'r2', slot: 1, staffId: null, staffName: null, staffCode: null, courseCode: 'MA102', courseName: 'Calculus', roomName: 'Hall B', startsAt: '2027-01-06T08:00:00.000Z', endsAt: '2027-01-06T11:00:00.000Z', vacancyReasons: ['No available staff'] },
];

describe('Pakistan input conversion', () => {
  it('uses +05:00 regardless of the browser timezone', () => {
    expect(pakistanInputToIso('2027-01-05T09:00')).toBe('2027-01-05T09:00:00+05:00');
    expect(toPakistanInput('2027-01-05T04:00:00.000Z')).toBe('2027-01-05T09:00');
  });
  it('rejects blank and impossible dates before a request', () => {
    expect(() => pakistanInputToIso('')).toThrow();
    expect(() => pakistanInputToIso('2027-02-30T09:00')).toThrow();
  });
});
describe('roster display and export', () => {
  it('counts assigned hours without counting vacant hours as staff workload', () => {
    expect(summarize(duties)).toEqual({ total: 2, assigned: 1, vacancies: 1, hours: 2 });
  });
  it('combines date, staff, room, and text filters', () => {
    expect(filterDuties(duties, { date: '2027-01-05', staff: 's1', room: 'Hall A', search: 'program' }).map(d => d.id)).toEqual(['d1']);
    expect(filterDuties(duties, { staff: 'vacant' }).map(d => d.id)).toEqual(['d2']);
  });
  it('builds scoped server export URLs with current filters', () => {
    expect(exportUrl('v1', 'pdf', { date: '2027-01-05', staff: 's1', room: 'Hall A' })).toBe('/api/rosters/versions/v1/export?format=pdf&staffId=s1&date=2027-01-05&roomName=Hall+A');
  });
});
