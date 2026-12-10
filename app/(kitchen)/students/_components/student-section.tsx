import { Pagination } from "./pagination";
import { StudentRow } from "./student-row";

import type { Student } from "@/types/student";

interface StudentSectionProps {
  students: Student[];
  meta:
    | {
        current_page: number;
        last_page: number;
        from: number | null;
        to: number | null;
        total: number;
      }
    | undefined;
  loading: boolean;
  accentColor: string;
  onPageChange: (p: number) => void;
  skeletonRows?: number;
  emptyMessage?: string;
  selectedStudents: Map<number, Student>;
  onSelect: (student: Student, checked: boolean) => void;
  onTopUp: (student: Student) => void;
  onStatusClick: (student: Student) => void;
  onRemove: (student: Student) => void;
  canTogglePayment: boolean;
}

export function StudentSection({
  students,
  meta,
  loading,
  accentColor,
  onPageChange,
  skeletonRows = 3,
  emptyMessage = "No students found.",
  selectedStudents,
  onSelect,
  onTopUp,
  onStatusClick,
  onRemove,
  canTogglePayment,
}: StudentSectionProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: skeletonRows }, (_, k) => (
          <div key={k} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }
  if (students.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        {emptyMessage}
      </p>
    );
  }
  return (
    <>
      <div className="space-y-2">
        {students.map((s) => (
          <StudentRow
            key={s.id}
            student={s}
            selected={selectedStudents.has(s.id)}
            onSelect={onSelect}
            onTopUp={onTopUp}
            onStatusClick={onStatusClick}
            onRemove={onRemove}
            canTogglePayment={canTogglePayment}
            accentColor={accentColor}
          />
        ))}
      </div>
      {meta && (
        <Pagination
          currentPage={meta.current_page}
          lastPage={meta.last_page}
          from={meta.from}
          to={meta.to}
          total={meta.total}
          onPageChange={onPageChange}
        />
      )}
    </>
  );
}
