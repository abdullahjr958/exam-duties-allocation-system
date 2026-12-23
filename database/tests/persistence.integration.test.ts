import {it,expect,afterAll} from 'vitest';
import {createDatabase} from '../src/index.js';
if(!process.env.TEST_DATABASE_URL)throw new Error('Run through the isolated integration harness');
const db=createDatabase(process.env.TEST_DATABASE_URL);
afterAll(()=>db.$disconnect());

it('persists records across independently constructed database clients',async()=>{
  const first=createDatabase(process.env.TEST_DATABASE_URL);
  const room=await first.room.create({data:{name:'DB-PERSISTENCE',description:'Stored in PostgreSQL'}});
  await first.$disconnect();
  const second=createDatabase(process.env.TEST_DATABASE_URL);
  try{expect(await second.room.findUnique({where:{id:room.id}})).toMatchObject({name:'DB-PERSISTENCE',description:'Stored in PostgreSQL'});}
  finally{await second.$disconnect();}
});
it('enforces workload and interval constraints at the database boundary',async()=>{
  await expect(db.staff.create({data:{staffCode:'DB-NEGATIVE',name:'Invalid',email:'negative@example.test',active:false,maxDuties:-1}})).rejects.toThrow();
  const staff=await db.staff.create({data:{staffCode:'DB-ZERO',name:'Zero limit',email:'zero@example.test',active:false,maxDuties:0,maxHours:0}});
  expect(staff.maxDuties).toBe(0);
  await expect(db.availabilityWindow.create({data:{staffId:staff.id,startsAt:new Date('2026-12-28T04:00:00Z'),endsAt:new Date('2026-12-28T04:00:00Z')}})).rejects.toThrow();
});
