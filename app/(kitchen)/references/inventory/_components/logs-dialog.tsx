"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { historyRowClass } from "@/lib/format";
import { inventoryQueries } from "@/lib/queries/inventory";

import { LogTypeBadge } from "./log-type-badge";

import type { InventoryItem, InventoryLog } from "@/types/inventory";

interface LogsDialogProps {
  item: InventoryItem | null;
  onClose: () => void;
}

export function LogsDialog({ item, onClose }: LogsDialogProps) {
  const [page, setPage] = useState(1);
  // Reset to page 1 whenever a different item's drawer is opened — adjusted
  // during render (React's documented pattern) rather than in an effect, to
  // avoid the extra cascading render a setState-in-effect would cause.
  const [prevItemId, setPrevItemId] = useState(item?.id);
  if (item?.id !== prevItemId) {
    setPrevItemId(item?.id);
    setPage(1);
  }

  const { data, isLoading } = useQuery(
    inventoryQueries.logs(item?.id, page),
  );
  const logs = data?.data;
  const meta = data?.meta;

  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Stock History: {item?.name}</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="space-y-2 py-2">
            {[1, 2, 3].map((k) => (
              <Skeleton key={k} className="h-8 w-full" />
            ))}
          </div>
        ) : !logs?.length ? (
          <p className="py-4 text-sm text-muted-foreground">
            No adjustment logs.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date/Time</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Change</TableHead>
                <TableHead className="text-right">After</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Adjusted By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log: InventoryLog) => (
                <TableRow key={log.id} className={historyRowClass(log.type)}>
                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString("en-PH", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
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
        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
