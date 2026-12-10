"use client";

import { useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { studentApi } from "@/lib/api/students";
import { studentKeys } from "@/lib/queries/students";

import type { ApiError } from "@/types/auth";
import type { SchoolMonth, SubscriptionPeriodPayload } from "@/types/student";

// ---------------------------------------------------------------------------
// Add Subscription Period dialog
// ---------------------------------------------------------------------------

const PAYMENT_SCHOOL_MONTHS: { value: SchoolMonth; label: string }[] = [
  { value: "june", label: "June" },
  { value: "july", label: "July" },
  { value: "august", label: "August" },
  { value: "september", label: "September" },
  { value: "october", label: "October" },
  { value: "november", label: "November" },
  { value: "december", label: "December" },
  { value: "january", label: "January" },
  { value: "february", label: "February" },
  { value: "march", label: "March" },
];

const SUBSCRIPTION_YEAR_MIN = 2020;
const SUBSCRIPTION_YEAR_MAX = 2099;

interface AddSubscriptionPeriodDialogProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
}

export function AddSubscriptionPeriodDialog({
  open,
  onClose,
  studentId,
}: AddSubscriptionPeriodDialogProps) {
  const queryClient = useQueryClient();
  const currentYear = new Date().getFullYear();
  const [startMonth, setStartMonth] = useState<SchoolMonth | "">("");
  const [startYear, setStartYear] = useState<number>(currentYear);
  const [endMonth, setEndMonth] = useState<SchoolMonth | "">("");
  const [endYear, setEndYear] = useState<number>(currentYear);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (payload: SubscriptionPeriodPayload) =>
      studentApi.addSubscriptionRange(studentId, payload),
    onSuccess: (result) => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.payments(studentId),
      });
      const skippedNote =
        result.skipped.length > 0
          ? ` ${result.skipped.length} already existed and were skipped.`
          : "";
      setSuccessMsg(
        `${result.created} ${result.created === 1 ? "month" : "months"} added.${skippedNote}`,
      );
    },
  });

  function handleClose() {
    setStartMonth("");
    setStartYear(currentYear);
    setEndMonth("");
    setEndYear(currentYear);
    setValidationError(null);
    setSuccessMsg(null);
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!startMonth || !endMonth) {
      setValidationError("Both start and end months are required.");
      return;
    }
    if (
      startYear < SUBSCRIPTION_YEAR_MIN ||
      startYear > SUBSCRIPTION_YEAR_MAX ||
      endYear < SUBSCRIPTION_YEAR_MIN ||
      endYear > SUBSCRIPTION_YEAR_MAX
    ) {
      setValidationError(
        `Year must be between ${SUBSCRIPTION_YEAR_MIN} and ${SUBSCRIPTION_YEAR_MAX}.`,
      );
      return;
    }
    setValidationError(null);
    mutation.mutate({
      subscription_start_month: startMonth as SchoolMonth,
      subscription_start_year: startYear,
      subscription_end_month: endMonth as SchoolMonth,
      subscription_end_year: endYear,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Subscription Period</DialogTitle>
          <DialogDescription>
            Add payment records for a new school month range.
          </DialogDescription>
        </DialogHeader>

        {successMsg ? (
          <>
            <div className="rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-800">
              {successMsg}
            </div>
            <DialogFooter>
              <Button onClick={handleClose}>Close</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="add-period-start-month">Start Month</Label>
                <Select
                  value={startMonth}
                  onValueChange={(v) => setStartMonth((v as SchoolMonth) ?? "")}
                >
                  <SelectTrigger id="add-period-start-month">
                    <SelectValue placeholder="Month…" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_SCHOOL_MONTHS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-period-start-year">Start Year</Label>
                <Input
                  id="add-period-start-year"
                  type="number"
                  min={SUBSCRIPTION_YEAR_MIN}
                  max={SUBSCRIPTION_YEAR_MAX}
                  value={startYear}
                  onChange={(e) => setStartYear(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-period-end-month">End Month</Label>
                <Select
                  value={endMonth}
                  onValueChange={(v) => setEndMonth((v as SchoolMonth) ?? "")}
                >
                  <SelectTrigger id="add-period-end-month">
                    <SelectValue placeholder="Month…" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_SCHOOL_MONTHS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-period-end-year">End Year</Label>
                <Input
                  id="add-period-end-year"
                  type="number"
                  min={SUBSCRIPTION_YEAR_MIN}
                  max={SUBSCRIPTION_YEAR_MAX}
                  value={endYear}
                  onChange={(e) => setEndYear(Number(e.target.value))}
                />
              </div>
            </div>

            {validationError && (
              <p role="alert" className="text-sm text-destructive">
                {validationError}
              </p>
            )}

            {mutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {(mutation.error as ApiError)?.message ??
                  "An error occurred. Please try again."}
              </p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Adding…" : "Add Period"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
