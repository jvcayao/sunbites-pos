import { cn } from "@/lib/utils";

import type { PosStudent } from "@/types/order";

interface SelectedStudentCardProps {
  student: PosStudent;
  onClear: () => void;
}

export function SelectedStudentCard({
  student,
  onClear,
}: SelectedStudentCardProps) {
  const creditBalance = parseFloat(student.credit_balance);
  const hasCredit = creditBalance > 0;

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
            {student.first_name.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-foreground">{student.full_name}</p>
            <p className="text-sm text-muted-foreground">
              {student.grade_level}
              {student.section ? ` — ${student.section}` : ""}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                  student.enrollment_status === "enrolled"
                    ? "bg-green-100 text-green-700"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {student.enrollment_status_label}
              </span>
              <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                {student.student_type_label}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label="Clear student selection"
          onClick={onClear}
          className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
        >
          ✕
        </button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/40 p-3">
        <div className="text-center">
          <p className="text-xs text-muted-foreground">Wallet</p>
          <p className="text-sm font-bold text-foreground">
            ₱{Number(student.wallet_balance).toFixed(2)}
          </p>
        </div>
        <div className="text-center">
          <p className="text-xs text-muted-foreground">Points</p>
          <p className="text-sm font-bold text-foreground">{student.points}</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-muted-foreground">Credit Owed</p>
          <p
            className={cn(
              "text-sm font-bold",
              hasCredit ? "text-destructive" : "text-foreground",
            )}
          >
            ₱{creditBalance.toFixed(2)}
          </p>
        </div>
      </div>

      {student.student_type === "subscription" &&
        student.subscription_daily_status && (
          <>
            {Object.values(student.subscription_daily_status).some(
              (s) => s.used >= s.limit && s.limit > 0,
            ) && (
              <div className="mt-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                ⚠ {student.first_name} has reached their daily{" "}
                {Object.entries(student.subscription_daily_status)
                  .filter(([, s]) => s.used >= s.limit && s.limit > 0)
                  .map(([cat]) => cat)
                  .join(" and ")}{" "}
                limit. Subscription payment is blocked for those categories.
              </div>
            )}
            <div className="mt-2 border-t border-border pt-2">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Daily Subscription
              </p>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(student.subscription_daily_status).map(
                  ([cat, s]) => (
                    <span
                      key={cat}
                      className={cn(
                        "text-xs font-medium capitalize",
                        s.used >= s.limit && s.limit > 0
                          ? "text-red-600"
                          : "text-green-700",
                      )}
                    >
                      {cat} {s.used}/{s.limit}{" "}
                      {s.used >= s.limit && s.limit > 0 ? "✗" : "✓"}
                    </span>
                  ),
                )}
              </div>
            </div>
          </>
        )}
    </div>
  );
}
