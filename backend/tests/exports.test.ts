import {it,expect} from 'vitest';
import {csvCell,toCsv} from '../src/exports.js';
it('quotes CSV fields and neutralizes formulas even after leading whitespace',()=>{
  expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
  expect(csvCell('  @formula')).toBe('"\'  @formula"');
  expect(csvCell('A "quoted", name')).toBe('"A ""quoted"", name"');
});
it('prints dates in institution timezone and preserves visible vacancies',()=>{
  const csv=toCsv([{id:'a',requirementId:'r',slot:1,staffId:null,staffName:null,staffCode:null,courseCode:'SE',courseName:'Software',roomName:'A',startsAt:new Date('2026-12-28T04:00:00Z'),endsAt:new Date('2026-12-28T06:00:00Z'),vacancyReasons:['NO_STAFF']}]);
  expect(csv).toContain('09:00');expect(csv).toContain('VACANT');expect(csv).toContain('NO_STAFF');
});
