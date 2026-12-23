import { describe, it, expect } from 'vitest';
import { staffCreateSchema, sessionSchema, windowsSchema } from '../src/schemas.js';
describe('request boundaries', () => {
  const staff = {staffCode:'A',name:'Abdullah',email:'a@example.test',maxDuties:0,username:'abdullah',password:'a long password'};
  it('permits zero caps but rejects negative, fractional and blank fields', () => {
    expect(staffCreateSchema.safeParse(staff).success).toBe(true);
    for(const patch of [{maxDuties:-1},{maxDuties:1.5},{name:'  '},{email:'not-an-email'},{password:'short'}]) expect(staffCreateSchema.safeParse({...staff,...patch}).success).toBe(false);
  });
  it('rejects missing timezone and zero or negative duration', () => {
    expect(windowsSchema.safeParse({windows:[{startsAt:'2026-12-28T09:00',endsAt:'2026-12-28T11:00'}]}).success).toBe(false);
    expect(windowsSchema.safeParse({windows:[{startsAt:'2026-12-28T11:00:00Z',endsAt:'2026-12-28T11:00:00Z'}]}).success).toBe(false);
    expect(windowsSchema.safeParse({windows:[]}).success).toBe(true);
  });
  it('rejects duplicate rooms and empty requirement sets', () => {
    const session = {courseCode:'SE',courseName:'Software',startsAt:'2026-12-28T09:00:00+05:00',endsAt:'2026-12-28T11:00:00+05:00',requirements:[{roomId:'room1',requiredCount:2}]};
    expect(sessionSchema.safeParse(session).success).toBe(true);
    expect(sessionSchema.safeParse({...session,requirements:[]}).success).toBe(false);
    expect(sessionSchema.safeParse({...session,requirements:[...session.requirements,...session.requirements]}).success).toBe(false);
  });
});
