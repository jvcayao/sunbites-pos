"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, ChevronUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { inventoryApi } from "@/lib/api/inventory";
import { cn } from "@/lib/utils";

import { AddItemForm } from "./add-item-form";
import { EditDialog } from "./edit-dialog";
import { HistorySection } from "./history-section";
import { LogsDialog } from "./logs-dialog";

import type { ApiError } from "@/types/auth";
import type { InventoryItem } from "@/types/inventory";

// ---------------------------------------------------------------------------
// Status Badge
// ---------------------------------------------------------------------------

const STATUS_BADGE_STYLES: Record<string, string> = {
  OK: "bg-green-100 text-green-700 border-green-300",
  LOW: "bg-yellow-100 text-amber-700 border-yellow-300",
  OUT: "bg-red-100 text-destructive border-red-300",
  OVER: "bg-orange-100 text-orange-700 border-orange-300",
};

const STATUS_LABEL: Record<string, string> = {
  OK: "OK ✓",
  LOW: "LOW ⚠",
  OUT: "OUT ✕",
  OVER: "OVER ▲",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium ${STATUS_BADGE_STYLES[status] ?? "bg-muted text-muted-foreground"}`}
    >
      {STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Log Type Badge (for history)
// ---------------------------------------------------------------------------

const LOG_TYPE_STYLES: Record<string, string> = {
  restock: "bg-green-100 text-green-700 border-green-300",
  sale: "bg-red-100 text-red-700 border-red-300",
  waste: "bg-red-100 text-red-700 border-red-300",
  manual: "bg-muted text-muted-foreground border-border",
};

export function LogTypeBadge({
  type,
  label,
}: {
  type: string;
  label?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium capitalize ${LOG_TYPE_STYLES[type] ?? "bg-muted text-muted-foreground"}`}
    >
      {label ?? type}
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// History row color helper
// ---------------------------------------------------------------------------

export function historyRowClass(type: string): string {
  if (type === "restock") return "bg-green-50";
  if (type === "sale" || type === "waste") return "bg-red-50";
  return "bg-muted/30";
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function ReferencesInventoryScreen() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"inventory" | "history">(
    "inventory",
  );
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [logsItem, setLogsItem] = useState<InventoryItem | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<number | null>(null);
  const [archivedExpanded, setArchivedExpanded] = useState(false);

  const {
    data: items,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["references-inventory"],
    queryFn: inventoryApi.list,
  });

  const activeItems = items?.filter((item) => !item.is_archived) ?? [];
  const archivedItems = items?.filter((item) => item.is_archived) ?? [];

  const deleteMutation = useMutation({
    mutationFn: (id: number) => inventoryApi.destroy(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["references-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["pos-menu-items"] });
      setDeletingId(null);
      setDeleteError(null);
      toast.success("Item deleted.");
    },
    onError: (err: ApiError) => {
      setDeleteError(err.message ?? "Failed to delete item.");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: number) => inventoryApi.archive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["references-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["pos-menu-items"] });
      setArchivingId(null);
      toast.success("Item archived.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to archive item."),
  });

  const unarchiveMutation = useMutation({
    mutationFn: (id: number) => inventoryApi.unarchive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["references-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["pos-menu-items"] });
      toast.success("Item unarchived.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to unarchive item."),
  });

  const COLSPAN = 8;

  function renderTableRows(rows: InventoryItem[], archived = false) {
    if (!rows.length) {
      return (
        <TableRow>
          <TableCell
            colSpan={COLSPAN}
            className="text-center text-sm text-muted-foreground"
          >
            {archived ? "No archived items." : "No inventory items."}
          </TableCell>
        </TableRow>
      );
    }

    return rows.map((item) => (
      <TableRow key={item.id} className={archived ? "opacity-60" : undefined}>
        <TableCell className="font-medium">{item.name}</TableCell>
        <TableCell className="text-right">{item.quantity}</TableCell>
        <TableCell>{item.unit}</TableCell>
        <TableCell className="text-right">{item.restock_threshold}</TableCell>
        <TableCell className="text-right">
          {item.overstock_threshold ? (
            item.overstock_threshold
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
        <TableCell className="text-right">
          {item.cost_per_unit ? (
            `₱${parseFloat(item.cost_per_unit).toFixed(2)}`
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
        <TableCell>
          {item.status ? (
            <StatusBadge status={item.status} />
          ) : (
            <span className="text-muted-foreground text-xs">—</span>
          )}
        </TableCell>
        <TableCell>
          <div className="flex justify-end gap-1">
            {!archived && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingItem(item)}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setLogsItem(item)}
                >
                  History
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => {
                    setDeletingId(item.id);
                    setDeleteError(null);
                  }}
                >
                  Delete
                </Button>
              </>
            )}
            {archived && (
              <Button
                variant="ghost"
                size="sm"
                disabled={
                  unarchiveMutation.isPending &&
                  unarchiveMutation.variables === item.id
                }
                onClick={() => unarchiveMutation.mutate(item.id)}
              >
                Unarchive
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>
    ));
  }

  return (
    <div className="p-6 space-y-6">
      {/* Tab navigation */}
      <div className="flex gap-1 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab("inventory")}
          className={cn(
            "px-4 py-2 text-sm font-medium transition-colors",
            activeTab === "inventory"
              ? "border-b-2 border-primary text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Inventory
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={cn(
            "px-4 py-2 text-sm font-medium transition-colors",
            activeTab === "history"
              ? "border-b-2 border-primary text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          History
        </button>
      </div>

      {activeTab === "inventory" && (
        <div className="space-y-6">
          {/* Add Item Form */}
          <AddItemForm />

          {/* Active Items Table */}
          <div className="rounded-xl border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item Name</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Low Alert</TableHead>
                  <TableHead className="text-right">Overstock</TableHead>
                  <TableHead className="text-right">Cost/Unit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  [...Array(4)].map((_, i) => (
                    <TableRow key={i}>
                      {[...Array(COLSPAN)].map((_, j) => (
                        <TableCell key={j}>
                          <div className="h-4 animate-pulse rounded bg-muted" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : isError ? (
                  <TableRow>
                    <TableCell
                      colSpan={COLSPAN}
                      className="text-center text-sm text-destructive"
                    >
                      Failed to load inventory.
                    </TableCell>
                  </TableRow>
                ) : (
                  renderTableRows(activeItems)
                )}
              </TableBody>
            </Table>
          </div>

          {/* Archived Items — collapsible section */}
          {!isLoading && archivedItems.length > 0 && (
            <div className="rounded-xl border border-border">
              <button
                type="button"
                onClick={() => setArchivedExpanded((p) => !p)}
                className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-muted/40 transition-colors rounded-xl"
              >
                <span>Archived Items ({archivedItems.length})</span>
                {archivedExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              {archivedExpanded && (
                <div className="border-t border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item Name</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead>Unit</TableHead>
                        <TableHead className="text-right">Low Alert</TableHead>
                        <TableHead className="text-right">Overstock</TableHead>
                        <TableHead className="text-right">Cost/Unit</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {renderTableRows(archivedItems, true)}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === "history" && <HistorySection items={activeItems} />}

      {/* Edit dialog */}
      <EditDialog item={editingItem} onClose={() => setEditingItem(null)} />

      {/* Logs dialog */}
      <LogsDialog item={logsItem} onClose={() => setLogsItem(null)} />

      {/* Delete confirm dialog */}
      <Dialog
        open={deletingId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingId(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Inventory Item</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this item? Items with adjustment
            history cannot be deleted and must be archived instead.
          </p>
          {deleteError && (
            <p role="alert" className="text-sm text-destructive">
              {deleteError}
            </p>
          )}
          {deleteError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
              This item has log history. Would you like to archive it instead?
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={archiveMutation.isPending}
                  onClick={() => {
                    if (deletingId !== null) {
                      setArchivingId(deletingId);
                      archiveMutation.mutate(deletingId, {
                        onSuccess: () => {
                          setDeletingId(null);
                          setDeleteError(null);
                          setArchivingId(null);
                        },
                      });
                    }
                  }}
                >
                  {archiveMutation.isPending && archivingId === deletingId
                    ? "Archiving…"
                    : "Archive Instead"}
                </Button>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setDeletingId(null);
                setDeleteError(null);
              }}
            >
              Cancel
            </Button>
            {!deleteError && (
              <Button
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={() =>
                  deletingId !== null && deleteMutation.mutate(deletingId)
                }
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
