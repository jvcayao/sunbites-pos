import { ChevronRight } from "lucide-react";

import { formatPeso } from "@/lib/format";
import { cn } from "@/lib/utils";

import { StatusBadge } from "./status-badge";

import type { StudentReportRow } from "@/lib/api/reports";

interface StudentReportRowItemProps {
  row: StudentReportRow;
  isExpanded: boolean;
  onToggle: () => void;
}

export function StudentReportRowItem({
  row,
  isExpanded,
  onToggle,
}: StudentReportRowItemProps) {
  return [
    <tr
      key={row.id}
      className="cursor-pointer hover:bg-muted/20"
      onClick={onToggle}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <td className="px-4 py-2.5 font-medium text-foreground">
        {row.full_name}
      </td>
      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
        {row.student_number}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">{row.grade_level}</td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {row.section ?? "—"}
      </td>
      <td className="px-4 py-2.5">
        <StatusBadge status={row.status} />
      </td>
      <td className="px-4 py-2.5 text-right">
        {formatPeso(row.wallet_balance)}
      </td>
      <td className="px-4 py-2.5 text-right font-semibold">
        {formatPeso(row.total_spent)}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        <ChevronRight
          className={cn(
            "h-4 w-4 transition-transform duration-150",
            isExpanded && "rotate-90",
          )}
          aria-hidden="true"
        />
      </td>
    </tr>,
    ...(isExpanded
      ? [
          <tr key={`${row.id}-detail`} className="bg-muted/10">
            <td colSpan={8} className="px-6 py-4">
              <div className="space-y-4">
                {/* Allergies + Notes */}
                {row.notes || row.allergies ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-lg border bg-card p-3">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Allergies
                      </p>
                      <p className="text-sm text-foreground">
                        {row.allergies ?? "None recorded"}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-card p-3">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Notes
                      </p>
                      <p className="text-sm text-foreground">
                        {row.notes ?? "None recorded"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-sm text-muted-foreground">
                    No notes or allergies recorded for this student.
                  </p>
                )}

                {/* Payment history — subscription students only */}
                {row.payment_history !== null && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Payment History
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {row.payment_history.map((entry) => (
                        <div
                          key={`${entry.month}-${entry.year}`}
                          className={cn(
                            "flex flex-col items-center rounded-md border px-2.5 py-1.5 text-center",
                            entry.status === "paid" &&
                              "border-green-300 bg-green-50 text-green-700",
                            entry.status === "unpaid" &&
                              "border-red-300 bg-red-50 text-red-700",
                            entry.status === "voided" &&
                              "border-border bg-muted text-muted-foreground line-through",
                            entry.status === "no_record" &&
                              "border-border bg-muted/40 text-muted-foreground",
                          )}
                        >
                          <span className="text-[10px] font-semibold">
                            {entry.month_label.slice(0, 3)}
                          </span>
                          <span className="text-[10px]">
                            {entry.status === "paid" && "✓"}
                            {entry.status === "unpaid" && "✗"}
                            {entry.status === "voided" && "—"}
                            {entry.status === "no_record" && "–"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </td>
          </tr>,
        ]
      : []),
  ];
}
