"use client";

import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { InventoryDiscrepancyRow, PaginatedMeta } from "@/lib/api/reports";

interface DiscrepancySummarySectionProps {
  isLoading: boolean;
  discrepancy: InventoryDiscrepancyRow[];
  meta?: PaginatedMeta;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
}

export function DiscrepancySummarySection({
  isLoading,
  discrepancy,
  meta,
  page,
  setPage,
}: DiscrepancySummarySectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Discrepancy Summary
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manual adjustments may indicate inventory counting errors or
            unrecorded losses. Items with frequent adjustments should be
            reviewed.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Item
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                # Adjustments
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                Net Change
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Last Adjusted
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 4 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : !discrepancy.length ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-sm text-muted-foreground"
                >
                  No manual adjustments recorded for this period.
                </td>
              </tr>
            ) : (
              discrepancy.map((row: InventoryDiscrepancyRow) => {
                const net = row.net_change;
                const isHighCount = row.adjustment_count >= 3;
                const rowClass =
                  net < 0 ? "bg-red-50" : net > 0 ? "bg-green-50" : "";
                return (
                  <tr
                    key={row.inventory_item_id}
                    className={cn("hover:brightness-95", rowClass)}
                  >
                    <td className="px-4 py-2.5 font-medium">{row.item_name}</td>
                    <td
                      className={cn(
                        "px-4 py-2.5 text-right",
                        isHighCount && "font-semibold text-amber-700",
                      )}
                    >
                      {row.adjustment_count}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2.5 text-right font-mono font-semibold",
                        net < 0
                          ? "text-destructive"
                          : net > 0
                            ? "text-green-700"
                            : "text-muted-foreground",
                      )}
                    >
                      {net >= 0 ? "+" : ""}
                      {row.net_change}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {formatDate(row.last_adjusted_at)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(page - 1) * meta.per_page + 1}–
            {Math.min(page * meta.per_page, meta.total)} of {meta.total}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= meta.last_page}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
