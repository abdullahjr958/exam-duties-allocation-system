import { BarChart3 } from 'lucide-react';
import type { Workload } from '../types';
import { hoursLabel } from '../lib';
export function WorkloadSummary({ workloads }: { workloads: Workload[] }) {
  if (!workloads.length) return null;
  const max = Math.max(...workloads.map(w => w.totalHours), 1);
  return <section className="section-card workload-card"><div className="section-title"><div><h2><BarChart3 size={19} />Workload distribution</h2><p>Assigned duties in this roster. Historical versions do not add to these totals.</p></div><span className="badge neutral">{workloads.length} staff</span></div><div className="workload-grid">{[...workloads].sort((a, b) => b.totalHours - a.totalHours || a.staffCode.localeCompare(b.staffCode)).map(w => <div className="workload-item" key={w.staffId}><div className="workload-label"><span><strong>{w.staffName}</strong><small>{w.staffCode}</small></span><span>{w.dutyCount} duties · <strong>{hoursLabel(w.totalHours)} h</strong></span></div><div className="workload-track"><div style={{ width: `${w.totalHours / max * 100}%` }} /></div></div>)}</div></section>;
}
