"use client";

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
import { inventoryApi } from "@/lib/api/inventory";
import { historyRowClass } from "@/lib/format";

import { LogTypeBadge } from "./references-inventory-screen";

import type { InventoryItem, InventoryLog } from "@/types/inventory";

interface LogsDialogProps {
  item: InventoryItem | null;
  onClose: () => void;
}

export function LogsDialog({ item, onClose }: LogsDialogProps) {
  const { data: logs, isLoading } = useQuery({
    queryKey: ["inventory-logs", item?.id],
    queryFn: () => inventoryApi.logs(item!.id),
    enabled: item !== null,
  });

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
        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
