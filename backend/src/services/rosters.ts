import type { PrismaClient, Prisma } from '@exam/database';
import { allocate,eligibility,workloads,type Assignment,type Requirement } from '../domain/allocation.js';
import { inputData,transaction,type Tx } from '../repositories/data.js';
import { AppError } from '../errors.js';
import type { SessionUser } from '../auth.js';
import {publicationChanges} from '../domain/publication.js';

export type PublicationNotice={staffIds:string[];versionId:string;version:number};
export type Duty={id:string;requirementId:string;slot:number;staffId:string|null;staffName:string|null;staffCode:string|null;courseCode:string;courseName:string;roomName:string;startsAt:Date;endsAt:Date;vacancyReasons:string[]};
type Db=Tx|PrismaClient;
function assertRevision(existing:{revision:number}|null,expected:number|null) {
  if((existing?.revision??null)!==expected) throw new AppError(409,'STALE_DRAFT','The draft changed. Refresh before trying again');
}
async function editableDraft(tx:Tx,expected:number) {
  const draft=await tx.draftRoster.findUnique({where:{id:'current'},include:{assignments:true}});
  if(!draft) throw new AppError(404,'NOT_FOUND','Generate a draft first');
  assertRevision(draft,expected);
  if(draft.lastPublishedRevision===draft.revision) throw new AppError(409,'ALREADY_PUBLISHED','Start a revision or generate a new draft before editing a published roster');
  const state=await tx.systemState.findUniqueOrThrow({where:{id:'current'}});
  if(state.dataRevision!==draft.sourceDataRevision) throw new AppError(409,'STALE_INPUTS','Staff, availability or exam data changed. Regenerate the draft or start a revision');
  return draft;
}

export async function getDraft(db:Db) {
  const draft=await db.draftRoster.findUnique({where:{id:'current'},include:{assignments:{orderBy:[{requirementId:'asc'},{slot:'asc'}]}}});
  if(!draft)return null;
  const [inputs,state]=await Promise.all([inputData(db),db.systemState.findUniqueOrThrow({where:{id:'current'}})]);
  const requirementMap=new Map(inputs.requirements.map(r=>[r.id,r]));
  const staffMap=new Map(inputs.staff.map(s=>[s.id,s]));
  const assignments:Duty[]=draft.assignments.filter(a=>requirementMap.has(a.requirementId)).map(a=>{
    const r=requirementMap.get(a.requirementId)!,s=a.staffId?staffMap.get(a.staffId):null;
    return {id:a.id,requirementId:a.requirementId,slot:a.slot,staffId:a.staffId,staffName:s?.name??null,staffCode:s?.staffCode??null,startsAt:r.startsAt,endsAt:r.endsAt,roomName:r.roomName,courseCode:r.courseCode,courseName:r.courseName,vacancyReasons:a.vacancyReasons};
  }).sort((a,b)=>a.startsAt.getTime()-b.startsAt.getTime()||a.roomName.localeCompare(b.roomName)||a.slot-b.slot);
  return {id:draft.id,revision:draft.revision,sourceVersionId:draft.sourceVersionId,published:draft.lastPublishedRevision===draft.revision,stale:state.dataRevision!==draft.sourceDataRevision,assignments,workloads:workloads(assignments,inputs.requirements,inputs.staff)};
}

async function replaceDraft(tx:Tx,assignments:Assignment[],expected:number|null,sourceVersionId:string|null) {
  const old=await tx.draftRoster.findUnique({where:{id:'current'}});assertRevision(old,expected);
  const state=await tx.systemState.findUniqueOrThrow({where:{id:'current'}});
  const data={revision:(old?.revision??0)+1,sourceDataRevision:state.dataRevision,sourceVersionId};
  await tx.draftRoster.upsert({where:{id:'current'},create:{id:'current',...data},update:data});
  await tx.draftAssignment.deleteMany({where:{draftId:'current'}});
  await tx.draftAssignment.createMany({data:assignments.map(a=>({...a,draftId:'current'}))});
  return getDraft(tx);
}
export function generateDraft(db:PrismaClient,body:{expectedRevision:number|null;confirmReplace:boolean}) {
  return transaction(db,async tx=>{
    const existing=await tx.draftRoster.findUnique({where:{id:'current'}});assertRevision(existing,body.expectedRevision);
    if(existing&&!body.confirmReplace)throw new AppError(409,'CONFIRM_REPLACE','Confirm replacing the current draft');
    const inputs=await inputData(tx);
    if(!inputs.requirements.length)throw new AppError(422,'NO_REQUIREMENTS','Add at least one exam session and room requirement first');
    const latest=await tx.publishedVersion.findFirst({orderBy:{version:'desc'}});
    return replaceDraft(tx,allocate(inputs.staff,inputs.requirements),body.expectedRevision,latest?.id??null);
  });
}
export function replaceAssignment(db:PrismaClient,id:string,body:{staffId:string|null;expectedRevision:number}) {
  return transaction(db,async tx=>{
    const draft=await editableDraft(tx,body.expectedRevision);
    const assignment=draft.assignments.find(a=>a.id===id);
    if(!assignment)throw new AppError(404,'NOT_FOUND','Assignment does not exist');
    if(body.staffId){
      const inputs=await inputData(tx), person=inputs.staff.find(s=>s.id===body.staffId),requirement=inputs.requirements.find(r=>r.id===assignment.requirementId);
      if(!person||!requirement)throw new AppError(404,'NOT_FOUND','Staff member or requirement does not exist');
      const reasons=eligibility(person,requirement,draft.assignments.filter(a=>a.id!==id),inputs.requirements);
      if(reasons.length)throw new AppError(422,'INELIGIBLE',`This replacement is not eligible: ${reasons.join(', ')}`,{reasons});
    }
    await tx.draftAssignment.update({where:{id},data:{staffId:body.staffId,vacancyReasons:body.staffId?[]:['MANUALLY_VACATED']}});
    await tx.draftRoster.update({where:{id:'current'},data:{revision:{increment:1}}});
    return getDraft(tx);
  });
}
export function reviseDraft(db:PrismaClient,body:{versionId:string;expectedRevision:number|null;confirmReplace:boolean}) {
  return transaction(db,async tx=>{
    const existing=await tx.draftRoster.findUnique({where:{id:'current'}});assertRevision(existing,body.expectedRevision);
    if(existing&&!body.confirmReplace)throw new AppError(409,'CONFIRM_REPLACE','Confirm replacing the current draft with a revision');
    const latest=await tx.publishedVersion.findFirst({orderBy:{version:'desc'},include:{duties:true}});
    if(!latest||latest.id!==body.versionId)throw new AppError(409,'STALE_VERSION','Only the latest published version can be revised');
    const {requirements}=await inputData(tx);
    const slots=new Set(requirements.flatMap(r=>Array.from({length:r.requiredCount},(_,i)=>`${r.id}:${i+1}`)));
    if(slots.size!==latest.duties.length||latest.duties.some(d=>!slots.has(`${d.requirementId}:${d.slot}`)))throw new AppError(409,'STALE_INPUTS','Exam requirements changed. Generate a new draft instead');
    return replaceDraft(tx,latest.duties.map(d=>({requirementId:d.requirementId,slot:d.slot,staffId:d.staffId,vacancyReasons:d.vacancyReasons})),body.expectedRevision,latest.id);
  });
}

function scopedDuties<T extends {staffId:string|null}>(duties:T[],user:SessionUser):T[] {
  return user.role==='STAFF'?duties.filter(d=>d.staffId===user.staffId):duties;
}
function snapshotWorkloads(duties:Duty[]) {
  const people=new Map<string,{id:string;name:string;staffCode:string}>();
  const requirements=new Map<string,Requirement>();
  for(const d of duties){
    if(d.staffId)people.set(d.staffId,{id:d.staffId,name:d.staffName!,staffCode:d.staffCode!});
    requirements.set(d.requirementId,{...d,id:d.requirementId,requiredCount:1});
  }
  return workloads(duties,[...requirements.values()],[...people.values()]);
}
export async function getPublished(db:Db,id:string,user:SessionUser) {
  const version=await db.publishedVersion.findUnique({where:{id},include:{duties:{...(user.role==='STAFF'?{where:{staffId:user.staffId??'__none__'}}:{}),orderBy:[{startsAt:'asc'},{roomName:'asc'},{slot:'asc'}]}}});
  if(!version)throw new AppError(404,'NOT_FOUND','Published roster does not exist');
  const duties=scopedDuties(version.duties,user);
  return {id:version.id,version:version.version,publishedAt:version.publishedAt,publishedBy:version.publishedBy,reason:version.reason,vacancyCount:duties.filter(d=>!d.staffId).length,dutyCount:duties.filter(d=>d.staffId).length,assignments:duties,workloads:snapshotWorkloads(duties)};
}
export async function listVersions(db:Db,user:SessionUser) {
  const rows=await db.publishedVersion.findMany({orderBy:{version:'desc'},...(user.role==='STAFF'?{include:{_count:{select:{duties:{where:{staffId:user.staffId??'__none__'}}}}}}:{})});
  return rows.map(v=>({id:v.id,version:v.version,publishedAt:v.publishedAt,publishedBy:v.publishedBy,reason:v.reason,vacancyCount:user.role==='STAFF'?0:v.vacancyCount,dutyCount:user.role==='STAFF'?(v as typeof v & {_count:{duties:number}})._count.duties:v.dutyCount}));
}

function changedStaff(previous:Duty[],next:Duty[]):string[] {
  const signatures=(duties:Duty[])=>{
    const map=new Map<string,string[]>();
    for(const d of duties)if(d.staffId){const rows=map.get(d.staffId)??[];rows.push(JSON.stringify([d.requirementId,d.slot,d.startsAt.toISOString(),d.endsAt.toISOString(),d.courseCode,d.courseName,d.roomName,d.staffName,d.staffCode]));map.set(d.staffId,rows);}
    return new Map([...map].map(([id,rows])=>[id,JSON.stringify(rows.sort())]));
  };
  const before=signatures(previous),after=signatures(next);
  return [...new Set([...before.keys(),...after.keys()])].filter(id=>before.get(id)!==after.get(id));
}
export async function publishDraft(db:PrismaClient,user:SessionUser,body:{expectedRevision:number;confirmVacancies:boolean;reason:string}) {
  return transaction(db,async tx=>{
    const draft=await editableDraft(tx,body.expectedRevision);
    const inputs=await inputData(tx);
    const requiredSlots=new Set(inputs.requirements.flatMap(r=>Array.from({length:r.requiredCount},(_,i)=>`${r.id}:${i+1}`)));
    if(draft.assignments.length!==requiredSlots.size||draft.assignments.some(a=>!requiredSlots.has(`${a.requirementId}:${a.slot}`)))throw new AppError(409,'STALE_INPUTS','Draft slots no longer match the exam requirements');
    for(const a of draft.assignments)if(a.staffId){
      const staff=inputs.staff.find(s=>s.id===a.staffId),r=inputs.requirements.find(r=>r.id===a.requirementId);
      const reasons=staff&&r?eligibility(staff,r,draft.assignments.filter(other=>other.id!==a.id),inputs.requirements):['MISSING_RECORD'];
      if(reasons.length)throw new AppError(422,'INELIGIBLE',`Draft contains an invalid assignment: ${reasons.join(', ')}`);
    }
    const latest=await tx.publishedVersion.findFirst({orderBy:{version:'desc'},include:{duties:true}});
    if((latest?.id??null)!==draft.sourceVersionId)throw new AppError(409,'STALE_VERSION','A newer version was published. Start a revision');
    if(latest&&!body.reason)throw new AppError(400,'REASON_REQUIRED','Explain the revision before publishing');
    const view=(await getDraft(tx))!;
    const vacancyCount=view.assignments.filter(a=>!a.staffId).length;
    if(vacancyCount&&!body.confirmVacancies)throw new AppError(409,'CONFIRM_VACANCIES',`Confirm publishing with ${vacancyCount} vacant duties`);
    const version=await tx.publishedVersion.create({data:{version:(latest?.version??0)+1,publisherId:user.id,publishedBy:user.username,reason:body.reason||'Initial publication',sourceDraftRevision:draft.revision,parentVersionId:latest?.id??null,vacancyCount,dutyCount:view.assignments.length-vacancyCount,duties:{create:view.assignments.map(({id:_id,...d})=>d)}}});
    const affected=changedStaff(latest?.duties??[],view.assignments);
    const details:Prisma.InputJsonObject={parentVersionId:latest?.id??null,sourceDraftRevision:draft.revision,changedStaffIds:affected,changes:publicationChanges(latest?.duties??[],view.assignments)};
    await tx.auditEntry.create({data:{actorId:user.id,actorUsername:user.username,action:latest?'ROSTER_REVISED':'ROSTER_PUBLISHED',versionId:version.id,details}});
    await tx.draftRoster.update({where:{id:'current'},data:{lastPublishedRevision:draft.revision}});
    return {published:await getPublished(tx,version.id,user),notice:{staffIds:affected,versionId:version.id,version:version.version}};
  });
}
