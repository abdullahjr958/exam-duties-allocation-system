import type {StaffInput, Requirement} from '../../backend/src/domain/allocation.js';
export const staff:StaffInput[] = Array.from({length:50},(_,i)=>({id:`staff-${i}`,staffCode:String(i).padStart(3,'0'),name:`Staff ${i}`,active:true,maxDuties:10,maxHours:50,availability:[{startsAt:new Date('2026-12-01T00:00:00Z'),endsAt:new Date('2027-02-01T00:00:00Z')}]}));
export const requirements:Requirement[]=[];
for(let i=0;i<100;i++)for(let room=0;room<(i<50?2:1);room++)requirements.push({id:`${i}-${room}`,roomName:`R-${room}`,courseCode:`SE-${i}`,courseName:`Exam ${i}`,startsAt:new Date(Date.UTC(2026,11,1+Math.floor(i/4),8+(i%4)*3)),endsAt:new Date(Date.UTC(2026,11,1+Math.floor(i/4),10+(i%4)*3)),requiredCount:1});

