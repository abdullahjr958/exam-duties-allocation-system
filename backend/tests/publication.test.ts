import {it,expect} from 'vitest';
import {publicationChanges} from '../src/domain/publication.js';
const before={requirementId:'r',slot:1,staffId:'A',staffName:'Teacher A',staffCode:'A',courseCode:'SE',courseName:'Software',roomName:'R101',startsAt:new Date('2026-12-28T04:00:00Z'),endsAt:new Date('2026-12-28T06:00:00Z'),vacancyReasons:[]};
it('records time changes even when the same staff member retains the duty',()=>{
  const changes=publicationChanges([before],[{...before,startsAt:new Date('2026-12-28T04:30:00Z')}]);
  expect(changes).toHaveLength(1);expect(changes[0]).toMatchObject({type:'UPDATED',before:{startsAt:'2026-12-28T04:00:00.000Z'},after:{startsAt:'2026-12-28T04:30:00.000Z'}});
});
it('records removed slots and added vacant slots with identifiable snapshots',()=>{
  const changes=publicationChanges([before],[{...before,requirementId:'new-room',staffId:null,staffName:null,staffCode:null,vacancyReasons:['NO_STAFF']}]);
  expect(changes).toHaveLength(2);
  expect(changes.find(c=>c.type==='REMOVED')).toMatchObject({before:{courseCode:'SE',roomName:'R101',staffName:'Teacher A'},after:null});
  expect(changes.find(c=>c.type==='ADDED')).toMatchObject({before:null,after:{staffId:null,vacancyReasons:['NO_STAFF']}});
});
it('does not record identical snapshots as changes',()=>{expect(publicationChanges([before],[{...before}])).toEqual([]);});
