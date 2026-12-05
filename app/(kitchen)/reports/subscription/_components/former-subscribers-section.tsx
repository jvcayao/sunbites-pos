"use client";

import type { HistoricalSubscriberRow } from "@/lib/api/reports";

interface FormerSubscribersSectionProps {
  historicalData: HistoricalSubscriberRow[] | undefined;
  show: boolean;
  onToggleShow: () => void;
}

export function FormerSubscribersSection({
  historicalData,
  show,
  onToggleShow,
}: FormerSubscribersSectionProps) {
  if (!historicalData?.length) {
    return null;
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onToggleShow}
        className="text-sm text-muted-foreground hover:text-foreground underline"
      >
        {show ? "Hide" : "Show"} {historicalData.length} former subscriber
        {historicalData.length > 1 ? "s" : ""} with paid records for this month
      </button>

      {show && (
        <div className="rounded-xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                  Student
                </th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                  Grade
                </th>
                <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                  Amount Paid
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {historicalData.map((row) => (
                <tr key={row.id} className="hover:bg-muted/20">
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-foreground">
                      {row.full_name}
                    </p>
                    {row.student_number && (
                      <p className="text-xs font-mono text-muted-foreground">
                        {row.student_number}
                      </p>
                    )}
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-muted text-muted-foreground border-border">
                      Switched
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {row.grade_level}
                    {row.section && <p className="text-xs">{row.section}</p>}
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium">
                    ₱
                    {row.payment_amount.toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
