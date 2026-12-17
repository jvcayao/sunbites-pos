import { cn } from "@/lib/utils";

import type { PosStudentSearchResult } from "@/types/order";

interface SearchResultsDropdownProps {
  results: PosStudentSearchResult[];
  onSelect: (student: PosStudentSearchResult) => void;
}

export function SearchResultsDropdown({
  results,
  onSelect,
}: SearchResultsDropdownProps) {
  if (!results.length) {
    return (
      <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-xl border border-border bg-popover p-3 shadow-lg">
        <p className="text-sm text-muted-foreground">No students found.</p>
      </div>
    );
  }

  return (
    <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-popover shadow-lg">
      {results.map((student) => {
        const isEnrolled = student.enrollment_status === "enrolled";
        return (
          <button
            key={student.id}
            type="button"
            disabled={!isEnrolled}
            onClick={() => isEnrolled && onSelect(student)}
            className={cn(
              "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors",
              isEnrolled
                ? "hover:bg-muted cursor-pointer"
                : "cursor-not-allowed opacity-65",
            )}
          >
            <div>
              <p className="text-sm font-medium text-foreground">
                {student.full_name}
              </p>
              <p className="text-xs text-muted-foreground">
                {student.grade_level}
                {student.section ? ` — ${student.section}` : ""}
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                isEnrolled
                  ? "bg-green-100 text-green-700"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {isEnrolled
                ? student.enrollment_status_label
                : "⛔ " + student.enrollment_status_label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
