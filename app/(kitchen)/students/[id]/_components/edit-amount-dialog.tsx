"use client";

import { startTransition, useEffect, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { studentApi } from "@/lib/api/students";
import { studentKeys } from "@/lib/queries/students";

import type { ApiError } from "@/types/auth";
import type { MonthlyPayment } from "@/types/student";

// ---------------------------------------------------------------------------
// EditAmountDialog
// ---------------------------------------------------------------------------

interface EditAmountDialogProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  payment: MonthlyPayment;
}

export function EditAmountDialog({
  open,
  onClose,
  studentId,
  payment,
}: EditAmountDialogProps) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState(payment.amount);
  const [error, setError] = useState<string | null>(null);
  const [savedIndicator, setSavedIndicator] = useState(false);

  useEffect(() => {
    if (open) {
      startTransition(() => {
        setAmount(payment.amount);
        setError(null);
        setSavedIndicator(false);
      });
    }
  }, [open, payment.amount]);

  const mutation = useMutation({
    mutationFn: () =>
      studentApi.updatePaymentAmount(studentId, payment.id, parseFloat(amount)),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.payments(studentId),
      });
      setSavedIndicator(true);
      setTimeout(() => {
        setSavedIndicator(false);
        onClose();
      }, 1200);
    },
    onError: (err: ApiError) => {
      setError(err.message ?? "An error occurred. Please try again.");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) {
      setError("Please enter a valid amount greater than 0.");
      return;
    }
    setError(null);
    mutation.mutate();
  }

  function handleOpenChange(isOpen: boolean) {
    if (!isOpen) {
      setError(null);
      setSavedIndicator(false);
      onClose();
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Adjust Amount for {payment.school_month_label} {payment.year}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-payment-amount">
              Amount (₱) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="edit-payment-amount"
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? "edit-payment-amount-error" : undefined}
            />
            {error && (
              <p
                id="edit-payment-amount-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {error}
              </p>
            )}
          </div>

          {savedIndicator && (
            <p className="text-sm font-semibold text-green-600" role="status">
              Saved
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || savedIndicator}
            >
              {mutation.isPending ? "Saving…" : "Save Amount"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
