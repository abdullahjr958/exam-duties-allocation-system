import { describe, it, expect } from 'vitest';
import { allocate, eligibility, workloads, type StaffInput, type Requirement } from '../src/domain/allocation.js';

const date = (hour: number) => new Date(Date.UTC(2026, 11, 28, 0, hour * 60));
const person = (id: string, extra: Partial<StaffInput> = {}): StaffInput => ({ id, name: id, staffCode: id, active: true, maxDuties: 10, maxHours: null, availability: [{ startsAt: date(0), endsAt: date(23) }], ...extra });
const req = (id: string, start = 9, end = 11, requiredCount = 1): Requirement => ({ id, startsAt: date(start), endsAt: date(end), roomName: id, courseCode: 'SE1', courseName: 'Software', requiredCount });

describe('greedy hours-balanced eligibility', () => {
  it('fills every required slot with different eligible people', () => {
    const result = allocate([person('A'), person('B')], [req('r', 9, 11, 2)]);
    expect(result.map(a => a.staffId)).toEqual(['A', 'B']);
  });
  it('rejects partial overlap but permits touching boundaries', () => {
    const requirements = [req('a', 9, 11), req('b', 10, 12), req('c', 11, 13)];
    const assigned = [{ requirementId: 'a', slot: 1, staffId: 'A', vacancyReasons: [] }];
    expect(eligibility(person('A'), requirements[1], assigned, requirements)).toContain('OVERLAP');
    expect(eligibility(person('A'), requirements[2], assigned, requirements)).toEqual([]);
  });
  it('requires complete availability and merges adjacent windows', () => {
    expect(allocate([person('A', { availability: [] })], [req('r')])[0].vacancyReasons.join()).toContain('UNAVAILABLE');
    const result = allocate([person('A', { availability: [{ startsAt: date(9), endsAt: date(10) }, { startsAt: date(10), endsAt: date(11) }] })], [req('r')]);
    expect(result[0].staffId).toBe('A');
  });
  it('does not fill across a gap in availability', () => {
    expect(allocate([person('A', { availability: [{ startsAt: date(8), endsAt: date(10) }, { startsAt: date(10.5), endsAt: date(12) }] })], [req('r', 9, 12)])[0].staffId).toBeNull();
  });
  it('enforces zero duty limit and optional hour limit', () => {
    const result = allocate([person('A', { maxDuties: 0 }), person('B', { maxHours: 1 })], [req('r')]);
    expect(result[0].staffId).toBeNull();
    expect(result[0].vacancyReasons.join()).toContain('DUTY_LIMIT');
    expect(result[0].vacancyReasons.join()).toContain('HOURS_LIMIT');
  });
  it('balances by total hours and is deterministic across input order', () => {
    const requirements = [req('a', 8, 11), req('b', 11, 12), req('c', 12, 14)];
    const result = allocate([person('B'), person('A')], requirements);
    expect(result.map(a => a.staffId)).toEqual(['A', 'B', 'B']);
    expect(allocate([person('A'), person('B')], [...requirements].reverse())).toEqual(result);
    expect(workloads(result, requirements, [person('A'), person('B')])).toEqual([
      { staffId: 'A', staffName: 'A', staffCode: 'A', dutyCount: 1, totalHours: 3 },
      { staffId: 'B', staffName: 'B', staffCode: 'B', dutyCount: 2, totalHours: 3 }
    ]);
  });
  it('excludes inactive staff and explains an empty staff pool', () => {
    expect(allocate([person('A', { active: false })], [req('r')])[0].staffId).toBeNull();
    expect(allocate([], [req('r')])[0].vacancyReasons).toEqual(['NO_STAFF']);
  });
});
