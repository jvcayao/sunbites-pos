"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { studentApi } from "@/lib/api/students";
import { branchKeys } from "@/lib/queries/branches";

import type { BranchMonthlyAmountConfig } from "@/types/student";

// ---------------------------------------------------------------------------
// Row component
// ---------------------------------------------------------------------------

interface ConfigRowProps {
  row: BranchMonthlyAmountConfig;
  year: number;
  onEdit: (row: BranchMonthlyAmountConfig) => void;
}

export function ConfigRow({ row, year, onEdit }: ConfigRowProps) {
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: () => studentApi.deleteBranchMonthlyAmount(row.id!),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: branchKeys.monthlyAmounts(year),
      });
    },
  });

  function handleDelete() {
    if (!window.confirm(`Revert ${row.label} to default?`)) return;
    deleteMutation.mutate();
  }

  return (
    <tr className="border-b border-border hover:bg-muted/20">
      <td className="px-4 py-3 text-sm font-medium">{row.label}</td>
      <td className="px-4 py-3 text-sm">{row.days}</td>
      <td className="px-4 py-3 text-sm">
        ₱{Number(row.amount).toLocaleString()}
      </td>
      <td className="px-4 py-3">
        <span
          className={cn(
            "text-[11px] font-bold px-2.5 py-1 rounded-full border",
            row.is_configured
              ? "bg-green-100 text-green-700 border-green-300"
              : "bg-muted text-muted-foreground border-border",
          )}
        >
          {row.is_configured ? "Configured" : "Default"}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onEdit(row)}
          >
            Edit
          </Button>
          {row.is_configured && row.id !== null && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="text-destructive hover:text-destructive"
            >
              {deleteMutation.isPending ? "Reverting…" : "Revert"}
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
