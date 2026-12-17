"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// WeekVisibilityDialog
// ---------------------------------------------------------------------------

interface WeekVisibilityDialogProps {
  open: boolean;
  isCurrentlyVisible: boolean;
  monthLabel: string;
  weekNumber: number;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function WeekVisibilityDialog({
  open,
  isCurrentlyVisible,
  monthLabel,
  weekNumber,
  isPending,
  onConfirm,
  onClose,
}: WeekVisibilityDialogProps) {
  const isHiding = isCurrentlyVisible;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>
            {isHiding
              ? `Hide ${monthLabel} — Week ${weekNumber} from Parents?`
              : `Publish ${monthLabel} — Week ${weekNumber} to Parents?`}
          </DialogTitle>
          <DialogDescription>
            {isHiding
              ? "Parents will no longer see this week's meal plan in the portal."
              : "Parents will be able to see this week's meal plan in the portal."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            className={cn(
              isHiding
                ? "bg-destructive text-white hover:bg-destructive/90"
                : "bg-primary text-primary-foreground hover:bg-primary/90",
            )}
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending
              ? isHiding
                ? "Hiding…"
                : "Publishing…"
              : isHiding
                ? "Yes, Hide It"
                : "Yes, Publish It"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
