import type { StudentReportSummary } from "@/lib/api/reports";

interface SummaryBreakdownProps {
  summary: StudentReportSummary;
  hasActiveFilters: boolean;
}

export function SummaryBreakdown({
  summary,
  hasActiveFilters,
}: SummaryBreakdownProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {hasActiveFilters ? "Matching Students" : "Total Enrolled"}
        </p>
        <p className="mt-1 text-2xl font-extrabold text-foreground">
          {summary.total}
        </p>
      </div>

      {summary.grade_breakdown &&
        Object.keys(summary.grade_breakdown).length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              By Grade
            </p>
            <div className="space-y-1">
              {Object.entries(summary.grade_breakdown).map(([grade, count]) => (
                <div
                  key={grade}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="text-foreground">{grade}</span>
                  <span className="font-semibold text-foreground">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

      {summary.status_breakdown &&
        Object.keys(summary.status_breakdown).length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              By Status
            </p>
            <div className="space-y-1">
              {Object.entries(summary.status_breakdown).map(
                ([status, count]) => (
                  <div
                    key={status}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="capitalize text-foreground">{status}</span>
                    <span className="font-semibold text-foreground">
                      {count}
                    </span>
                  </div>
                ),
              )}
            </div>
          </div>
        )}
    </div>
  );
}
