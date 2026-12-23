import {it,expect} from 'vitest';
import {performance} from 'node:perf_hooks';
import {allocate,eligibility} from '../../backend/src/domain/allocation.js';

import {staff,requirements} from '../fixtures/benchmark.js';

it('allocates 50 staff / 100 sessions / 150 room requirements within 5 seconds without any eligibility violation',()=>{
  const start=performance.now();const result=allocate(staff,requirements);const elapsed=performance.now()-start;
  expect(result).toHaveLength(150);expect(result.every(r=>r.staffId!==null)).toBe(true);expect(elapsed).toBeLessThan(5000);
  for(const assignment of result){
    const person=staff.find(p=>p.id===assignment.staffId)!;
    expect(eligibility(person,requirements.find(r=>r.id===assignment.requirementId)!,result.filter(a=>a!==assignment),requirements)).toEqual([]);
  }
  console.log(`Allocation benchmark: ${elapsed.toFixed(1)} ms (50 staff, 100 sessions, 150 room requirements)`);
});

it('replacement eligibility excludes the assignment being replaced so a staff member at their cap can retain it',()=>{
  const r=requirements[0];const person={...staff[0],maxDuties:1};
  const assignment={requirementId:r.id,slot:1,staffId:person.id,vacancyReasons:[]};
  expect(eligibility(person,r,[],[r])).toEqual([]);
  expect(eligibility(person,r,[assignment],[r])).toEqual(['DUTY_LIMIT','OVERLAP']);
});
