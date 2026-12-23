export type StaffInput = { id: string; name: string; staffCode: string; active: boolean; maxDuties: number; maxHours: number | null; availability: { startsAt: Date; endsAt: Date }[] };
export type Requirement = { id: string; startsAt: Date; endsAt: Date; roomName: string; courseCode: string; courseName: string; requiredCount: number };
export type Assignment = { requirementId: string; slot: number; staffId: string | null; vacancyReasons: string[] };
export type Workload = { staffId: string; staffName: string; staffCode: string; dutyCount: number; totalHours: number };
export const durationMinutes = (r: Pick<Requirement, 'startsAt' | 'endsAt'>) => (r.endsAt.getTime() - r.startsAt.getTime()) / 60000;
export const overlaps = (a: Pick<Requirement, 'startsAt' | 'endsAt'>, b: Pick<Requirement, 'startsAt' | 'endsAt'>) => a.startsAt < b.endsAt && b.startsAt < a.endsAt;

function covers(staff: StaffInput, requirement: Requirement): boolean {
  let coveredUntil = requirement.startsAt.getTime();
  for (const window of [...staff.availability].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())) {
    if (window.endsAt.getTime() <= coveredUntil) continue;
    if (window.startsAt.getTime() > coveredUntil) return false;
    coveredUntil = window.endsAt.getTime();
    if (coveredUntil >= requirement.endsAt.getTime()) return true;
  }
  return false;
}

export function eligibility(staff: StaffInput, requirement: Requirement, assignments: Assignment[], requirements: Requirement[]): string[] {
  const reasons: string[] = [];
  const map = new Map(requirements.map(r => [r.id, r]));
  const assigned = assignments.filter(a => a.staffId === staff.id);
  if (!staff.active) reasons.push('INACTIVE');
  if (!covers(staff, requirement)) reasons.push('UNAVAILABLE');
  if (assigned.length >= staff.maxDuties) reasons.push('DUTY_LIMIT');
  let minutes = 0;
  for (const assignment of assigned) {
    const previous = map.get(assignment.requirementId);
    if (!previous) throw new Error('Assignment references a missing requirement');
    minutes += durationMinutes(previous);
    if (overlaps(previous, requirement) && !reasons.includes('OVERLAP')) reasons.push('OVERLAP');
  }
  if (staff.maxHours !== null && minutes + durationMinutes(requirement) > staff.maxHours * 60 + 1e-7) reasons.push('HOURS_LIMIT');
  return reasons;
}

export function workloads(assignments: Assignment[], requirements: Requirement[], staff: Pick<StaffInput, 'id' | 'name' | 'staffCode'>[]): Workload[] {
  const map = new Map(requirements.map(r => [r.id, r]));
  return [...staff].sort((a, b) => a.staffCode.localeCompare(b.staffCode)).map(person => {
    const own = assignments.filter(a => a.staffId === person.id);
    const minutes = own.reduce((sum, a) => sum + durationMinutes(map.get(a.requirementId)!), 0);
    return { staffId: person.id, staffName: person.name, staffCode: person.staffCode, dutyCount: own.length, totalHours: Math.round(minutes / 60 * 100) / 100 };
  });
}

export function allocate(staff: StaffInput[], requirements: Requirement[]): Assignment[] {
  const result: Assignment[] = [];
  const ordered = [...requirements].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.roomName.localeCompare(b.roomName) || a.id.localeCompare(b.id));
  const totals = new Map(staff.map(s => [s.id, { minutes: 0, count: 0 }]));
  for (const requirement of ordered) {
    for (let slot = 1; slot <= requirement.requiredCount; slot++) {
      const checked = staff.map(s => ({ person: s, reasons: eligibility(s, requirement, result, requirements) }));
      const eligible = checked.filter(c => c.reasons.length === 0).sort((a, b) => {
        const x = totals.get(a.person.id)!, y = totals.get(b.person.id)!;
        return x.minutes - y.minutes || x.count - y.count || a.person.staffCode.localeCompare(b.person.staffCode);
      });
      const chosen = eligible[0]?.person;
      const exclusions = new Map<string, number>();
      for (const c of checked) for (const reason of c.reasons) exclusions.set(reason, (exclusions.get(reason) ?? 0) + 1);
      result.push({ requirementId: requirement.id, slot, staffId: chosen?.id ?? null, vacancyReasons: chosen ? [] : staff.length ? [...exclusions.entries()].sort().map(([reason, count]) => `${reason}:${count}`) : ['NO_STAFF'] });
      if (chosen) {
        const total = totals.get(chosen.id)!;
        total.count++;
        total.minutes += durationMinutes(requirement);
      }
    }
  }
  return result;
}
