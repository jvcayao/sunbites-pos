"use client";

import { useState } from "react";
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
import { branchKeys } from "@/lib/queries/branches";

import type { ApiError } from "@/types/auth";
import type { BranchMonthlyAmountConfig } from "@/types/student";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const YEAR_MIN = 2020;
export const YEAR_MAX = 2099;

// ---------------------------------------------------------------------------
// Edit Days Dialog
// ---------------------------------------------------------------------------

interface EditDaysDialogProps {
  row: BranchMonthlyAmountConfig | null;
  year: number;
  dailyMealRate: number;
  onClose: () => void;
}

export function EditDaysDialog({
  row,
  year,
  dailyMealRate,
  onClose,
}: EditDaysDialogProps) {
  const queryClient = useQueryClient();
  // `null` means untouched, so the field shows the selected row's current days
  // without an effect writing state on open — the project forbids setState
  // inside useEffect.
  const [draftDays, setDraftDays] = useState<number | null>(null);
  const [amountOverride, setAmountOverride] = useState("");
  const [error, setError] = useState<string | null>(null);

  const days = draftDays ?? row?.days ?? 0;

  function handleClose() {
    setDraftDays(null);
    setAmountOverride("");
    setError(null);
    onClose();
  }

  const mutation = useMutation({
    mutationFn: () => {
      if (!row) throw new Error("No row selected.");
      const overrideAmount =
        amountOverride.trim() !== "" &&
        !isNaN(parseFloat(amountOverride)) &&
        parseFloat(amountOverride) > 0
          ? parseFloat(amountOverride)
          : undefined;
      if (row.is_configured && row.id !== null) {
        return studentApi.updateBranchMonthlyAmount(row.id, {
          days,
          ...(overrideAmount !== undefined ? { amount: overrideAmount } : {}),
        });
      }
      return studentApi.createBranchMonthlyAmount({
        school_month: row.school_month,
        year,
        days,
        ...(overrideAmount !== undefined ? { amount: overrideAmount } : {}),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: branchKeys.monthlyAmounts(year),
      });
      handleClose();
    },
    onError: (err: ApiError) => {
      setError(err.message ?? "An error occurred. Please try again.");
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (days < 0 || days > 31) {
      setError("Days must be between 0 and 31.");
      return;
    }
    if (year < YEAR_MIN || year > YEAR_MAX) {
      setError(`Year must be between ${YEAR_MIN} and ${YEAR_MAX}.`);
      return;
    }
    if (amountOverride.trim() !== "") {
      const overrideNum = parseFloat(amountOverride);
      if (isNaN(overrideNum) || overrideNum <= 0) {
        setError("Amount override must be a positive number.");
        return;
      }
    }
    setError(null);
    mutation.mutate();
  }

  function handleOpenChange(isOpen: boolean) {
    if (!isOpen) {
      handleClose();
    }
  }

  const computedAmount = days * dailyMealRate;
  const isZeroDays = days === 0;

  function handleDaysChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = Number(e.target.value);
    setDraftDays(value);
    if (value === 0) {
      setAmountOverride("");
    }
  }

  return (
    <Dialog open={row !== null} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Edit {row?.label ?? ""} — {year}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-days">
              School Days <span className="text-destructive">*</span>
            </Label>
            <Input
              id="edit-days"
              type="number"
              min={0}
              max={31}
              value={days}
              onChange={handleDaysChange}
              aria-invalid={!!error}
            />
            <p className="text-xs text-muted-foreground">
              Computed amount:{" "}
              <span className="font-semibold text-primary">
                ₱{computedAmount.toLocaleString()}
              </span>{" "}
              {isZeroDays ? (
                <span className="text-muted-foreground">(no charge)</span>
              ) : (
                <>
                  (₱{dailyMealRate} × {days} days)
                </>
              )}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-amount-override">
              Amount Override{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </Label>
            <Input
              id="edit-amount-override"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Leave blank to use computed amount"
              value={amountOverride}
              onChange={(e) => setAmountOverride(e.target.value)}
              disabled={isZeroDays}
            />
            {isZeroDays ? (
              <p className="text-xs text-muted-foreground">
                No charge — month has no school activity. Students will not be
                billed for this month.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Leave blank to use computed amount.
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
