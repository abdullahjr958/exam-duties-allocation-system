export type SnapshotSource={requirementId:string;slot:number;staffId:string|null;staffName:string|null;staffCode:string|null;courseCode:string;courseName:string;roomName:string;startsAt:Date;endsAt:Date;vacancyReasons:string[]};
export type DutySnapshot=Omit<SnapshotSource,'startsAt'|'endsAt'> & {startsAt:string;endsAt:string};
export type DutyChange={requirementId:string;slot:number;type:'ADDED'|'REMOVED'|'UPDATED';before:DutySnapshot|null;after:DutySnapshot|null;previousStaffId:string|null;staffId:string|null};
function snapshot(d:SnapshotSource):DutySnapshot {
  return {requirementId:d.requirementId,slot:d.slot,staffId:d.staffId,staffName:d.staffName,staffCode:d.staffCode,courseCode:d.courseCode,courseName:d.courseName,roomName:d.roomName,startsAt:d.startsAt.toISOString(),endsAt:d.endsAt.toISOString(),vacancyReasons:[...d.vacancyReasons]};
}
export function publicationChanges(previous:SnapshotSource[],next:SnapshotSource[]):DutyChange[]{
  const key=(d:SnapshotSource)=>`${d.requirementId}:${d.slot}`;
  const before=new Map(previous.map(d=>[key(d),snapshot(d)])),after=new Map(next.map(d=>[key(d),snapshot(d)]));
  const changes:DutyChange[]=[];
  for(const id of [...new Set([...before.keys(),...after.keys()])].sort()){
    const old=before.get(id)??null,current=after.get(id)??null;
    if(JSON.stringify(old)===JSON.stringify(current))continue;
    const duty=(current??old)!;
    changes.push({requirementId:duty.requirementId,slot:duty.slot,type:!old?'ADDED':!current?'REMOVED':'UPDATED',before:old,after:current,previousStaffId:old?.staffId??null,staffId:current?.staffId??null});
  }
  return changes;
}
