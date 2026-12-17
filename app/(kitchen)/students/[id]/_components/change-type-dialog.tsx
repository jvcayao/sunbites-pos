"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { studentApi } from "@/lib/api/students";
import { studentKeys } from "@/lib/queries/students";

import { DowngradeConfirmDialog } from "./downgrade-confirm-dialog";

import type { ApiError } from "@/types/auth";

// ---------------------------------------------------------------------------
// ChangeTypeDialog
// ---------------------------------------------------------------------------

interface ChangeTypeDialogProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  currentType: "subscription" | "non_subscription";
}

export function ChangeTypeDialog({
  open,
  onClose,
  studentId,
  currentType,
}: ChangeTypeDialogProps) {
  // Upgrade path: simple toggle (non_subscription → subscription)
  // Hooks must be declared unconditionally before any early returns.
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => studentApi.updateType(studentId, "subscription"),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.detail(studentId),
      });
      queryClient.invalidateQueries({
        queryKey: studentKeys.listByType("subscription"),
      });
      queryClient.invalidateQueries({
        queryKey: studentKeys.listByType("non_subscription"),
      });
      toast.success("Student type updated successfully.");
      onClose();
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to update student type.");
      onClose();
    },
  });

  // For the downgrade direction, delegate to the dedicated dialog.
  if (currentType === "subscription") {
    return (
      <DowngradeConfirmDialog
        open={open}
        onClose={onClose}
        studentId={studentId}
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>
            Switch from Wallet (Pay-per-meal) to Subscription
          </DialogTitle>
          <DialogDescription>
            After switching, use the Payments tab to add a subscription period.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Updating…" : "Confirm"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
