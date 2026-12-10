import type { EligibleParent } from "@/types/reminder";

export function isAllSent(parent: EligibleParent): boolean {
  return (
    parent.unpaid_periods.length > 0 &&
    parent.unpaid_periods.every((p) => p.was_sent)
  );
}

export function uniqueStudentNames(parent: EligibleParent): string {
  const seen = new Set<number>();
  const names: string[] = [];
  for (const period of parent.unpaid_periods) {
    for (const s of period.students) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        names.push(s.full_name);
      }
    }
  }
  return names.join(", ") || "—";
}
