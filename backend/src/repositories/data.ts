import { Prisma, type PrismaClient } from '@exam/database';
import type { Requirement, StaffInput } from '../domain/allocation.js';

export type Tx = Prisma.TransactionClient;
export async function transaction<T>(db:PrismaClient,fn:(tx:Tx)=>Promise<T>):Promise<T> {
  for(let attempt=0;;attempt++) {
    try {return await db.$transaction(async tx=>{
      // A no-op UPDATE acquires the row lock and respects Prisma's configured schema.
      await tx.systemState.update({where:{id:'current'},data:{dataRevision:{increment:0}}});
      return fn(tx);
    },{isolationLevel:'Serializable',timeout:20000,maxWait:10000});}
    catch(error) {if((error as {code?:string}).code!=='P2034'||attempt>=2) throw error;}
  }
}
export async function inputData(tx:Tx|PrismaClient):Promise<{staff:StaffInput[];requirements:Requirement[]}> {
  const [staff,rows]=await Promise.all([
    tx.staff.findMany({include:{availability:true},orderBy:{staffCode:'asc'}}),
    tx.roomRequirement.findMany({include:{session:true,room:true}})
  ]);
  return {staff,requirements:rows.map(r=>({id:r.id,requiredCount:r.requiredCount,startsAt:r.session.startsAt,endsAt:r.session.endsAt,roomName:r.room.name,courseCode:r.session.courseCode,courseName:r.session.courseName}))};
}
export async function changedInputs(tx:Tx) {
  await tx.systemState.update({where:{id:'current'},data:{dataRevision:{increment:1}}});
}
