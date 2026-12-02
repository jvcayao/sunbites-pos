"use client";

import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTimeWithYear } from "@/lib/format";
import { cn } from "@/lib/utils";

import { historyRowClass, LogTypeBadge } from "./inventory-report-screen";

import type { DatePreset } from "./inventory-report-screen";
import type {
  InventoryHistoryState,
  InventoryReportLog,
  PaginatedMeta,
} from "@/lib/api/reports";
import type { InventoryItem } from "@/types/inventory";

const LOG_TYPES = [
  { value: "", label: "All Types" },
  { value: "restock", label: "Restock" },
  { value: "waste", label: "Waste" },
  { value: "manual", label: "Manual" },
  { value: "sale", label: "Sale" },
];

interface LogHistorySectionProps {
  preset: DatePreset;
  onPresetChange: (preset: DatePreset) => void;
  histFilters: InventoryHistoryState;
  setHistFilters: Dispatch<SetStateAction<InventoryHistoryState>>;
  inventoryItems?: InventoryItem[];
  onApply: () => void;
  histLoading: boolean;
  histError: boolean;
  histLogs: InventoryReportLog[];
  histMeta?: PaginatedMeta;
  histPage: number;
  setHistPage: Dispatch<SetStateAction<number>>;
}

export function LogHistorySection({
  preset,
  onPresetChange,
  histFilters,
  setHistFilters,
  inventoryItems,
  onApply,
  histLoading,
  histError,
  histLogs,
  histMeta,
  histPage,
  setHistPage,
}: LogHistorySectionProps) {
  return (
    <div className="space-y-3">
      <h2 className="text-base font-semibold text-foreground">Log History</h2>

      {/* Date preset tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(["today", "week", "month", "custom"] as DatePreset[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPresetChange(p)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors capitalize",
              preset === p
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background hover:border-primary/50",
            )}
          >
            {p === "today"
              ? "Today"
              : p === "week"
                ? "This Week"
                : p === "month"
                  ? "This Month"
                  : "Custom Range"}
          </button>
        ))}
      </div>

      {/* Filters row */}
      <div className="flex flex-wrap items-end gap-3">
        {preset === "custom" && (
          <>
            <div className="space-y-1">
              <Label htmlFor="hist-from" className="text-xs">
                From
              </Label>
              <Input
                id="hist-from"
                type="date"
                className="h-8 w-36 text-xs"
                value={histFilters.from}
                onChange={(e) =>
                  setHistFilters((p) => ({ ...p, from: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hist-to" className="text-xs">
                To
              </Label>
              <Input
                id="hist-to"
                type="date"
                className="h-8 w-36 text-xs"
                value={histFilters.to}
                onChange={(e) =>
                  setHistFilters((p) => ({ ...p, to: e.target.value }))
                }
              />
            </div>
          </>
        )}
        <div className="space-y-1">
          <Label htmlFor="hist-type" className="text-xs">
            Type
          </Label>
          <Select
            value={histFilters.type}
            onValueChange={(v) =>
              setHistFilters((p) => ({ ...p, type: v ?? "" }))
            }
          >
            <SelectTrigger id="hist-type" className="h-8 w-36 text-xs">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              {LOG_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value} className="text-xs">
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="hist-item" className="text-xs">
            Item
          </Label>
          <Select
            value={
              histFilters.item_id !== undefined
                ? String(histFilters.item_id)
                : ""
            }
            onValueChange={(v) =>
              setHistFilters((p) => ({
                ...p,
                item_id: v ? Number(v) : undefined,
              }))
            }
          >
            <SelectTrigger id="hist-item" className="h-8 w-44 text-xs">
              <SelectValue placeholder="All Items" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="" className="text-xs">
                All Items
              </SelectItem>
              {(inventoryItems ?? [])
                .filter((i) => !i.is_archived)
                .map((inv) => (
                  <SelectItem
                    key={inv.id}
                    value={String(inv.id)}
                    className="text-xs"
                  >
                    {inv.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onApply}>
          Apply
        </Button>
      </div>

      {/* History table */}
      <div className="rounded-xl border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Date/Time
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Item Name
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Type
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                Change
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                After
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Reason
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Adjusted By
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Order #
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {histLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : histError ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-sm text-destructive"
                >
                  Failed to load history.
                </td>
              </tr>
            ) : !histLogs.length ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-sm text-muted-foreground"
                >
                  No history records for this period.
                </td>
              </tr>
            ) : (
              histLogs.map((log: InventoryReportLog) => (
                <tr
                  key={log.id}
                  className={cn(
                    "hover:brightness-95",
                    historyRowClass(log.type),
                  )}
                >
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap text-muted-foreground">
                    {formatDateTimeWithYear(log.created_at)}
                  </td>
                  <td className="px-4 py-2.5 font-medium">
                    {log.item_name_snapshot}
                  </td>
                  <td className="px-4 py-2.5">
                    <LogTypeBadge type={log.type} label={log.type_label} />
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    <span
                      className={
                        parseFloat(log.quantity_change) >= 0
                          ? "text-green-600"
                          : "text-destructive"
                      }
                    >
                      {parseFloat(log.quantity_change) >= 0 ? "+" : ""}
                      {log.quantity_change}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {log.stock_after}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {log.reason}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {log.adjusted_by ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {log.order_id ?? "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* History pagination */}
      {histMeta && histMeta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(histPage - 1) * histMeta.per_page + 1}–
            {Math.min(histPage * histMeta.per_page, histMeta.total)} of{" "}
            {histMeta.total}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={histPage <= 1}
              onClick={() => setHistPage((p) => p - 1)}
            >
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={histPage >= histMeta.last_page}
              onClick={() => setHistPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
