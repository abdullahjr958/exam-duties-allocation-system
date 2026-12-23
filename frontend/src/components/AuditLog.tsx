import { History } from 'lucide-react';
import { useApi } from '../api';
import type { Audit, AuditChange, Duty, Version } from '../types';
import { dateLabel, timeLabel } from '../lib';
import { Empty, ErrorNotice, Loading } from './ui';

function dutyDescription(duty: Omit<Duty, 'id'> | null) {
  if (!duty) return 'No duty';
  return `${duty.courseCode} · ${duty.courseName} · ${duty.roomName} · ${dateLabel(duty.startsAt)} ${timeLabel(duty.startsAt)}–${timeLabel(duty.endsAt)} PKT · ${duty.staffName ?? 'Vacant'}${duty.staffCode ? ` (${duty.staffCode})` : ''}${duty.vacancyReasons.length ? ` · ${duty.vacancyReasons.join(', ')}` : ''}`;
}
function Change({ change }: { change: AuditChange }) {
  return <li><strong>{change.type === 'ADDED' ? 'Added' : change.type === 'REMOVED' ? 'Removed' : 'Updated'} · Position {change.slot}</strong>
    {change.before && <div>Before: {dutyDescription(change.before)}</div>}
    {change.after && <div>After: {dutyDescription(change.after)}</div>}
  </li>;
}
export function AuditLog({ versions }: { versions: Version[] }) {
  const query = useApi<Audit[]>('/audit');
  return <section className="section-card workload-card">
    <div className="section-title"><div><h2><History size={18} />Publication audit</h2><p>Responsible coordinator, publication time, and changes captured with each version.</p></div></div>
    <ErrorNotice error={query.error} retry={() => void query.refetch()} />
    {query.isPending ? <Loading label="Loading publication audit…" /> : !query.data?.length ? <Empty title="No audit entries yet" description="Each publication adds a permanent audit entry." /> :
      <div className="table-wrap"><table><thead><tr><th>Action</th><th>Coordinator</th><th>Published · PKT</th><th>Version</th><th>Change details</th></tr></thead><tbody>
        {query.data.map(entry => {
          const version = versions.find(v => v.id === entry.versionId);
          const changes = entry.details.changes ?? [];
          return <tr key={entry.id}>
            <td><span className={`badge ${entry.action === 'ROSTER_REVISED' ? 'blue' : 'green'}`}>{entry.action === 'ROSTER_REVISED' ? 'Roster revised' : entry.action === 'ROSTER_PUBLISHED' ? 'Roster published' : entry.action}</span></td>
            <td>{entry.actorUsername}</td><td>{dateLabel(entry.createdAt)}<small className="cell-sub">{timeLabel(entry.createdAt)}</small></td>
            <td>{version ? `v${version.version}` : entry.versionId}</td>
            <td><details><summary>{changes.length} duty changes</summary><p className="muted text-small">{entry.details.changedStaffIds?.length ?? 0} staff with changed duties{entry.details.sourceDraftRevision !== undefined ? ` · Draft revision ${entry.details.sourceDraftRevision}` : ''}</p><ul className="audit-changes">{changes.map((change, index) => <Change key={index} change={change} />)}</ul></details></td>
          </tr>;
        })}
      </tbody></table></div>}
  </section>;
}
