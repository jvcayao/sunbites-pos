"use client";

import { useState } from "react";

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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { studentApi } from "@/lib/api/students";
import { studentKeys } from "@/lib/queries/students";

import type { ApiError } from "@/types/auth";
import type { MonthlyPayment } from "@/types/student";

// ---------------------------------------------------------------------------
// VoidPaymentDialog
// ---------------------------------------------------------------------------

interface VoidPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  payment: MonthlyPayment | null;
}

export function VoidPaymentDialog({
  open,
  onClose,
  studentId,
  payment,
}: VoidPaymentDialogProps) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () => studentApi.voidPayment(studentId, payment!.id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.payments(studentId),
      });
      queryClient.invalidateQueries({
        queryKey: studentKeys.detail(studentId),
      });
      toast.success("Payment voided.");
      setReason("");
      onClose();
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to void payment.");
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setReason("");
          onClose();
        }
      }}
    >
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>
            Void Payment — {payment?.school_month_label} {payment?.year}
          </DialogTitle>
          <DialogDescription>
            This marks the ₱{payment?.amount} payment as voided. Issue any
            refund separately via wallet top-up.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="void-reason">Reason (required)</Label>
          <Textarea
            id="void-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Student downgraded mid-month. Refund issued separately."
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => mutation.mutate()}
            disabled={!reason.trim() || mutation.isPending}
          >
            {mutation.isPending ? "Voiding…" : "Void Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
