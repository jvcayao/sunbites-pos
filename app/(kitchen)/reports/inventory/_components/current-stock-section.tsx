"use client";

import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { SummaryCard } from "./summary-card";
import { StatusBadge } from "./status-badge";

import type { InventoryReportRow, PaginatedMeta } from "@/lib/api/reports";

const STATUS_FILTERS = [
  { value: "", label: "All Status" },
  { value: "OK", label: "OK" },
  { value: "LOW", label: "Low" },
  { value: "OUT", label: "Out" },
  { value: "OVER", label: "Over" },
];

interface CurrentStockSectionProps {
  summary?: {
    total_items: number;
    out_of_stock: number;
    below_threshold: number;
    over_stock: number;
  };
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  isLoading: boolean;
  isError: boolean;
  rows: InventoryReportRow[];
  meta?: PaginatedMeta;
  page: number;
  setPage: Dispatch<SetStateAction<number>>;
}

export function CurrentStockSection({
  summary,
  statusFilter,
  onStatusFilterChange,
  isLoading,
  isError,
  rows,
  meta,
  page,
  setPage,
}: CurrentStockSectionProps) {
  return (
    <>
      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <SummaryCard
            label="Out of Stock"
            value={summary.out_of_stock}
            colorClass="border-red-200 bg-red-50"
          />
          <SummaryCard
            label="Below Threshold"
            value={summary.below_threshold}
            colorClass="border-yellow-200 bg-yellow-50"
          />
          <SummaryCard
            label="Overstock"
            value={summary.over_stock ?? 0}
            colorClass="border-orange-200 bg-orange-50"
          />
        </div>
      )}

      {/* Stock Snapshot Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Stock Snapshot
          </h2>
          <Select
            value={statusFilter}
            onValueChange={(v) => onStatusFilterChange(v ?? "")}
          >
            <SelectTrigger className="w-36 h-8 text-xs">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((s) => (
                <SelectItem key={s.value} value={s.value} className="text-xs">
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-xl border border-border bg-card overflow-x-auto">
          {isError ? (
            <p className="px-4 py-8 text-center text-sm text-destructive">
              Failed to load inventory data. Please try again.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                    Item Name
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                    Unit
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                    Current Stock
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                    Alert Threshold
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                    Overstock
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                    Cost/Unit
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                    Status
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                    Last Updated
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 8 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <Skeleton className="h-4 w-full" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : !rows.length ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-muted-foreground"
                    >
                      No inventory data found.
                    </td>
                  </tr>
                ) : (
                  rows.map((row: InventoryReportRow) => (
                    <tr key={row.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-medium text-foreground">
                        {row.name}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {row.unit}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-2.5 text-right font-semibold",
                          row.status === "OUT" && "text-red-600",
                          row.status === "LOW" && "text-amber-600",
                        )}
                      >
                        {row.quantity}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted-foreground">
                        {row.restock_threshold}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted-foreground">
                        {row.overstock_threshold ?? (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted-foreground">
                        {row.cost_per_unit != null
                          ? `₱${row.cost_per_unit.toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {formatDate(row.updated_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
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
    </>
  );
}
