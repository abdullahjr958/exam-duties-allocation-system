import bcrypt from 'bcryptjs';
import { createDatabase } from './index.js';

const db=createDatabase();
function checkedPassword(value:string|undefined,label:string):string {
  if(!value||value.length<10||value.length>128||Buffer.byteLength(value,'utf8')>72)throw new Error(`${label} must be 10–128 characters and at most 72 UTF-8 bytes`);
  return value;
}
async function main(){
  const username=process.env.SEED_COORDINATOR_USERNAME??'coordinator';
  const password=checkedPassword(process.env.SEED_COORDINATOR_PASSWORD,'SEED_COORDINATOR_PASSWORD');
  const existing=await db.user.findUnique({where:{username}});
  if(existing&&existing.role!=='COORDINATOR')throw new Error('The coordinator username belongs to a staff account');
  const passwordHash=await bcrypt.hash(password,12);
  const demo=process.env.SEED_DEMO==='true';
  const staffHash=demo?await bcrypt.hash(checkedPassword(process.env.SEED_STAFF_PASSWORD,'SEED_STAFF_PASSWORD'),12):null;
  await db.$transaction(async tx=>{
    await tx.systemState.update({where:{id:'current'},data:{dataRevision:{increment:0}}});
    await tx.user.upsert({where:{username},create:{username,passwordHash,role:'COORDINATOR'},update:{}});
    if(demo){
      const start=new Date('2026-12-28T00:00:00+05:00'),end=new Date('2026-12-31T00:00:00+05:00');
      for(const [code,name] of [['DEMO-01','Ayesha Khan'],['DEMO-02','Bilal Ahmed'],['DEMO-03','Sara Malik'],['DEMO-04','Omar Farooq']]){
        const staff=await tx.staff.upsert({where:{staffCode:code},create:{staffCode:code,name,email:`${code.toLowerCase()}@example.test`,maxDuties:5,maxHours:12},update:{}});
        await tx.user.upsert({where:{username:code.toLowerCase()},create:{username:code.toLowerCase(),passwordHash:staffHash!,role:'STAFF',staffId:staff.id},update:{}});
        await tx.availabilityWindow.upsert({where:{id:`seed-window-${code}`},create:{id:`seed-window-${code}`,staffId:staff.id,startsAt:start,endsAt:end},update:{}});
      }
      const rooms=[];
      for(const name of ['A-101','A-102'])rooms.push(await tx.room.upsert({where:{name},create:{name,description:'Demo examination room'},update:{}}));
      const exams=[['seed-exam-1','SEN-311','Software Construction','2026-12-28T09:00:00+05:00','2026-12-28T11:00:00+05:00'],['seed-exam-2','CSC-221','Database Systems','2026-12-28T12:00:00+05:00','2026-12-28T14:00:00+05:00'],['seed-exam-3','SEN-321','Software Quality','2026-12-29T09:00:00+05:00','2026-12-29T12:00:00+05:00']];
      for(const [id,courseCode,courseName,startsAt,endsAt] of exams){
        await tx.examSession.upsert({where:{id},create:{id,courseCode,courseName,startsAt:new Date(startsAt),endsAt:new Date(endsAt)},update:{}});
        for(const room of rooms)await tx.roomRequirement.upsert({where:{sessionId_roomId:{sessionId:id,roomId:room.id}},create:{sessionId:id,roomId:room.id,requiredCount:1},update:{}});
      }
    }
    await tx.systemState.update({where:{id:'current'},data:{dataRevision:{increment:1}}});
  });
  console.log(`Coordinator account ready: ${username}. Existing passwords were preserved.${demo?' Demo data ready; staff logins demo-01 through demo-04.':''}`);
}
try{await main();}finally{await db.$disconnect();}
