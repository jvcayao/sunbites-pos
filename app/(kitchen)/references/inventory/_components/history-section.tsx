"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { inventoryApi } from "@/lib/api/inventory";
import { historyRowClass } from "@/lib/format";

import { LogTypeBadge } from "./references-inventory-screen";

import type {
  InventoryHistoryFilters,
  InventoryHistoryLog,
  InventoryItem,
} from "@/types/inventory";

const HISTORY_LOG_TYPES = [
  { value: "", label: "All Types" },
  { value: "restock", label: "Restock" },
  { value: "waste", label: "Waste" },
  { value: "manual", label: "Manual" },
  { value: "sale", label: "Sale" },
];

interface HistorySectionProps {
  items: InventoryItem[];
}

export function HistorySection({ items }: HistorySectionProps) {
  const [filters, setFilters] = useState<InventoryHistoryFilters>({});
  const [appliedFilters, setAppliedFilters] = useState<InventoryHistoryFilters>(
    {},
  );
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["inventory-history", appliedFilters, page],
    queryFn: () => inventoryApi.history({ ...appliedFilters, page }),
  });

  function applyFilters() {
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  const meta = data?.meta;
  const logs = data?.data;

  return (
    <div className="mt-6 space-y-4">
      <h2 className="text-lg font-semibold text-foreground">
        Inventory History
      </h2>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="hist-from">From</Label>
          <Input
            id="hist-from"
            type="date"
            className="w-38"
            value={filters.from ?? ""}
            onChange={(e) =>
              setFilters((p) => ({ ...p, from: e.target.value || undefined }))
            }
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hist-to">To</Label>
          <Input
            id="hist-to"
            type="date"
            className="w-38"
            value={filters.to ?? ""}
            onChange={(e) =>
              setFilters((p) => ({ ...p, to: e.target.value || undefined }))
            }
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hist-type">Type</Label>
          <Select
            value={filters.type ?? ""}
            onValueChange={(v) =>
              setFilters((p) => ({ ...p, type: v || undefined }))
            }
          >
            <SelectTrigger id="hist-type" className="w-36">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              {HISTORY_LOG_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="hist-item">Item</Label>
          <Select
            value={filters.item_id !== undefined ? String(filters.item_id) : ""}
            onValueChange={(v) =>
              setFilters((p) => ({ ...p, item_id: v ? Number(v) : undefined }))
            }
          >
            <SelectTrigger id="hist-item" className="w-44">
              <SelectValue placeholder="All Items" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Items</SelectItem>
              {items.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="button" variant="outline" onClick={applyFilters}>
          Apply Filters
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date/Time</TableHead>
              <TableHead>Item Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Change</TableHead>
              <TableHead className="text-right">After</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Adjusted By</TableHead>
              <TableHead>Order #</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  {[...Array(8)].map((_, j) => (
                    <TableCell key={j}>
                      <div className="h-4 animate-pulse rounded bg-muted" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center text-sm text-destructive"
                >
                  Failed to load history.
                </TableCell>
              </TableRow>
            ) : !logs?.length ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center text-sm text-muted-foreground"
                >
                  No history records found.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log: InventoryHistoryLog) => (
                <TableRow key={log.id} className={historyRowClass(log.type)}>
                  <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                    {new Date(log.created_at).toLocaleString("en-PH", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </TableCell>
                  <TableCell className="font-medium">
                    {log.item_name_snapshot}
                  </TableCell>
                  <TableCell>
                    <LogTypeBadge type={log.type} label={log.type_label} />
                  </TableCell>
                  <TableCell className="text-right font-mono">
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
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {log.stock_after}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {log.reason}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {log.adjusted_by ?? "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {log.order_id ?? "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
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
