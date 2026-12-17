"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { SchoolMonthKey } from "@/types/meal-planner";

// ---------------------------------------------------------------------------
// ResetMealPlanDialog
// ---------------------------------------------------------------------------

interface ResetMealPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeMonth: SchoolMonthKey;
  activeWeek: number;
  isPending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ResetMealPlanDialog({
  open,
  onOpenChange,
  activeMonth,
  activeWeek,
  isPending,
  onConfirm,
  onCancel,
}: ResetMealPlanDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset Meal Plan</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          This will reset Week {activeWeek} of {activeMonth} to the default
          pattern. Any custom entries will be overwritten.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending ? "Resetting…" : "Reset"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
