import {describe,it,expect,beforeAll,afterAll} from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import {createDatabase} from '@exam/database';
import {createApp} from '../../backend/src/app.js';
import {transaction} from '../../backend/src/repositories/data.js';

if(!process.env.TEST_DATABASE_URL) throw new Error('Use npm run test:integration with an explicitly isolated database');
const db=createDatabase(process.env.TEST_DATABASE_URL);
const notices:{staffIds:string[];versionId:string;version:number}[]=[];
const app=createApp({db,config:{jwtSecret:'integration-secret-32-characters-minimum',appOrigin:'http://localhost:5173',production:false,port:3001},onPublished:async notice=>{notices.push(notice);}});
const admin=request.agent(app), staffClient=request.agent(app);
const mutate=(agent:any,method:'post'|'put',path:string,body:unknown)=>agent[method](`/api${path}`).set('X-Requested-With','ExamDuties').send(body);
const data=async(response:PromiseLike<any>,status=200)=>{const r=await response;expect(r.status,JSON.stringify(r.body)).toBe(status);return r.body.data;};
let staffA:any,staffB:any,session:any,draft:any,version1:any;
beforeAll(async()=>{await db.user.create({data:{username:'coordinator',passwordHash:await bcrypt.hash('test-password-123',4),role:'COORDINATOR'}});});
afterAll(()=>db.$disconnect());

describe('FR-01 to FR-12 integrated PostgreSQL workflow',()=>{
  it('locks the state row in the configured PostgreSQL schema',async()=>{
    expect(await transaction(db,tx=>tx.systemState.count())).toBe(1);
  });
  it('logs in, hashes staff credentials and excludes staff from coordinator APIs',async()=>{
    await data(mutate(admin,'post','/auth/login',{username:'coordinator',password:'test-password-123'}));
    staffA=await data(mutate(admin,'post','/staff',{staffCode:'A',name:'Teacher A',email:'a@example.test',maxDuties:3,maxHours:null,username:'teacher-a',password:'test-password-123'}),201);
    staffB=await data(mutate(admin,'post','/staff',{staffCode:'B',name:'Teacher B',email:'b@example.test',maxDuties:3,maxHours:null,username:'teacher-b',password:'test-password-123'}),201);
    expect((await db.user.findUniqueOrThrow({where:{username:'teacher-a'}})).passwordHash).not.toBe('test-password-123');
    await data(mutate(staffClient,'post','/auth/login',{username:'teacher-a',password:'test-password-123'}));
    expect((await staffClient.get('/api/staff')).status).toBe(403);
    expect((await mutate(staffClient,'post','/rooms',{name:'Denied'})).status).toBe(403);
  });
  it('records sessions, rejects room overlaps, generates a visible vacancy and fills it safely',async()=>{
    const room=await data(mutate(admin,'post','/rooms',{name:'R-101'}),201);
    const body={courseCode:'SEN-311',courseName:'Software Construction',startsAt:'2026-12-28T09:00:00+05:00',endsAt:'2026-12-28T11:00:00+05:00',requirements:[{roomId:room.id,requiredCount:1}]};
    session=await data(mutate(admin,'post','/sessions',body),201);
    expect((await mutate(admin,'post','/sessions',{...body,courseCode:'Other'})).status).toBe(409);
    draft=await data(mutate(admin,'post','/rosters/generate',{expectedRevision:null,confirmReplace:false}));
    expect(draft.assignments[0].staffId).toBeNull();
    expect(draft.assignments[0].vacancyReasons.join()).toContain('UNAVAILABLE');
    const response=await mutate(admin,'put',`/rosters/assignments/${draft.assignments[0].id}`,{staffId:staffA.id,expectedRevision:draft.revision});
    expect(response.status).toBe(422);
    for(const person of [staffA,staffB]) await data(mutate(admin,'put',`/staff/${person.id}/availability`,{windows:[{startsAt:body.startsAt,endsAt:body.endsAt}]}));
    expect((await admin.get('/api/rosters/draft')).body.data.stale).toBe(true);
    expect((await mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:true})).status).toBe(409);
    draft=await data(mutate(admin,'post','/rosters/generate',{expectedRevision:draft.revision,confirmReplace:true}));
    expect(draft.assignments[0].staffId).toBe(staffA.id);
    expect(draft.workloads.find((s:any)=>s.staffId===staffA.id)).toMatchObject({dutyCount:1,totalHours:2});
  });
  it('rejects stale writes and publishes an immutable historical snapshot',async()=>{
    const stale=await mutate(admin,'put',`/rosters/assignments/${draft.assignments[0].id}`,{staffId:staffB.id,expectedRevision:draft.revision-1||999});
    expect(stale.status).toBe(409);
    version1=await data(mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:false}));
    expect(version1.version).toBe(1);
    expect((await mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:false})).status).toBe(409);
    expect(await db.auditEntry.count()).toBe(1);
    await expect(db.publishedDuty.update({where:{id:version1.assignments[0].id},data:{staffName:'Changed'}})).rejects.toThrow();
    await expect(db.publishedVersion.delete({where:{id:version1.id}})).rejects.toThrow();
    await expect(db.auditEntry.updateMany({data:{action:'Changed'}})).rejects.toThrow();
    const own=await data(staffClient.get('/api/rosters/latest'));
    expect(own.assignments).toHaveLength(1);expect(own.workloads).toHaveLength(1);
    expect((await staffClient.get(`/api/rosters/versions/${version1.id}/export?format=csv&staffId=${staffB.id}`)).text).not.toContain('Teacher B');
  });
  it('revises without overwriting history and notifies removed and newly assigned staff',async()=>{
    draft=await data(mutate(admin,'post','/rosters/revise',{versionId:version1.id,expectedRevision:draft.revision,confirmReplace:true}));
    draft=await data(mutate(admin,'put',`/rosters/assignments/${draft.assignments[0].id}`,{staffId:staffB.id,expectedRevision:draft.revision}));
    expect((await mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:false})).status).toBe(400);
    const version2=await data(mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:false,reason:'Replacement approved by coordinator'}));
    expect(version2.version).toBe(2);
    expect(notices.at(-1)?.staffIds.sort()).toEqual([staffA.id,staffB.id].sort());
    expect((await data(admin.get(`/api/rosters/versions/${version1.id}`))).assignments[0].staffName).toBe('Teacher A');
    expect((await data(staffClient.get('/api/rosters/latest'))).assignments).toHaveLength(0);
    const pdf=await admin.get(`/api/rosters/versions/${version2.id}/export?format=pdf`);expect(pdf.status).toBe(200);expect(pdf.headers['content-type']).toContain('application/pdf');
    await data(mutate(admin,'put',`/staff/${staffB.id}`,{staffCode:'B',name:'Renamed Teacher',email:'b@example.test',maxDuties:3,maxHours:null,active:true}));
    expect((await data(admin.get(`/api/rosters/versions/${version2.id}`))).assignments[0].staffName).toBe('Teacher B');
    expect(await db.auditEntry.count()).toBe(2);
    expect((await db.examSession.findUniqueOrThrow({where:{id:session.id}})).courseCode).toBe('SEN-311');
  });
  it('rolls back multi-record changes if a transaction fails',async()=>{
    await expect(db.$transaction(async tx=>{await tx.room.create({data:{name:'ROLLBACK'}});throw new Error('cancel');})).rejects.toThrow('cancel');
    expect(await db.room.findUnique({where:{name:'ROLLBACK'}})).toBeNull();
  });
  it('serializes competing coordinator writes and requires explicit vacancy publication confirmation',async()=>{
    draft=await data(mutate(admin,'post','/rosters/generate',{expectedRevision:draft.revision,confirmReplace:true}));
    const path=`/rosters/assignments/${draft.assignments[0].id}`;
    const responses=await Promise.all([mutate(admin,'put',path,{staffId:staffA.id,expectedRevision:draft.revision}),mutate(admin,'put',path,{staffId:staffB.id,expectedRevision:draft.revision})]);
    expect(responses.map(r=>r.status).sort()).toEqual([200,409]);
    draft=await data(admin.get('/api/rosters/draft'));
    draft=await data(mutate(admin,'put',path,{staffId:null,expectedRevision:draft.revision}));
    expect((await mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:false,reason:'Confirmed staffing shortage'})).status).toBe(409);
    const published=await data(mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:true,reason:'Confirmed staffing shortage'}));
    expect(published.vacancyCount).toBe(1);
    const csv=await admin.get(`/api/rosters/versions/${published.id}/export?format=csv&staffId=vacant&date=2026-12-28`);
    expect(csv.text).toContain('VACANT');expect(csv.text).toContain('09:00');
    const staffCsv=await staffClient.get(`/api/rosters/versions/${published.id}/export?format=csv&staffId=vacant`);
    expect(staffCsv.text).not.toContain('VACANT');
    const versions=await data(staffClient.get('/api/rosters/versions'));
    expect(versions[0]).toMatchObject({vacancyCount:0,dutyCount:0});
  });
  it('audits schedule changes with unchanged staff and requirements removed from the next roster',async()=>{
    const publish=async(reason:string)=>{
      draft=await data(mutate(admin,'post','/rosters/generate',{expectedRevision:draft.revision,confirmReplace:true}));
      return data(mutate(admin,'post','/rosters/publish',{expectedRevision:draft.revision,confirmVacancies:true,reason}));
    };
    await publish('Restore normal coverage');
    const [currentSession]=await data(admin.get('/api/sessions'));
    const update={courseCode:currentSession.courseCode,courseName:currentSession.courseName,startsAt:'2026-12-28T09:30:00+05:00',endsAt:'2026-12-28T10:30:00+05:00',requirements:currentSession.requirements.map((r:any)=>({roomId:r.roomId,requiredCount:r.requiredCount}))};
    await data(mutate(admin,'put',`/sessions/${currentSession.id}`,update));
    const adjusted=await publish('Exam time corrected');
    const timeAudit=await db.auditEntry.findFirstOrThrow({where:{versionId:adjusted.id}});
    expect((timeAudit.details as any).changes).toEqual([expect.objectContaining({type:'UPDATED',previousStaffId:staffA.id,staffId:staffA.id,before:expect.objectContaining({startsAt:'2026-12-28T04:00:00.000Z'}),after:expect.objectContaining({startsAt:'2026-12-28T04:30:00.000Z'})})]);
    const room=await data(mutate(admin,'post','/rooms',{name:'R-102'}),201);
    await data(mutate(admin,'put',`/sessions/${currentSession.id}`,{...update,requirements:[{roomId:room.id,requiredCount:1}]}));
    const moved=await publish('Room requirement moved');
    const removedAudit=await db.auditEntry.findFirstOrThrow({where:{versionId:moved.id}});
    expect((removedAudit.details as any).changes).toEqual(expect.arrayContaining([expect.objectContaining({type:'REMOVED',before:expect.objectContaining({roomName:'R-101'}),after:null}),expect.objectContaining({type:'ADDED',before:null,after:expect.objectContaining({roomName:'R-102'})})]));
    expect((await data(admin.get('/api/rosters/draft'))).published).toBe(true);
  });
});
