"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { studentApi } from "@/lib/api/students";
import { studentKeys } from "@/lib/queries/students";
import { cn } from "@/lib/utils";

import type { MonthlyPayment, SchoolMonth } from "@/types/student";

const SCHOOL_MONTHS: { value: SchoolMonth; label: string; short: string }[] = [
  { value: "june", label: "June", short: "Jun" },
  { value: "july", label: "July", short: "Jul" },
  { value: "august", label: "August", short: "Aug" },
  { value: "september", label: "September", short: "Sep" },
  { value: "october", label: "October", short: "Oct" },
  { value: "november", label: "November", short: "Nov" },
  { value: "december", label: "December", short: "Dec" },
  { value: "january", label: "January", short: "Jan" },
  { value: "february", label: "February", short: "Feb" },
  { value: "march", label: "March", short: "Mar" },
];

// ---------------------------------------------------------------------------
// Month payment badges
// ---------------------------------------------------------------------------

interface MonthBadgesProps {
  studentId: number;
  payments: Omit<MonthlyPayment, "voided_at" | "void_reason">[];
  canToggle: boolean;
}

export function MonthBadges({
  studentId,
  payments,
  canToggle,
}: MonthBadgesProps) {
  const queryClient = useQueryClient();

  const toggleMutation = useMutation({
    mutationFn: (paymentId: number) =>
      studentApi.togglePayment(studentId, paymentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.listAll });
    },
  });

  return (
    <div className="flex flex-wrap gap-1.5">
      {SCHOOL_MONTHS.map((month) => {
        const payment = payments.find((p) => p.school_month === month.value);
        if (!payment) return null;
        const isPaid = payment.status === "paid";

        return (
          <button
            key={month.value}
            type="button"
            onClick={() => canToggle && toggleMutation.mutate(payment.id)}
            disabled={!canToggle || toggleMutation.isPending}
            className={cn(
              "rounded-full text-[11px] font-bold px-3 py-1 border transition-colors",
              isPaid
                ? "bg-green-100 text-green-700 border-green-300"
                : "bg-red-100 text-destructive border-red-300",
              !canToggle && "cursor-default",
            )}
          >
            {month.short} &apos;{String(payment.year).slice(-2)}{" "}
            {isPaid ? "✓" : "✗"}
          </button>
        );
      })}
    </div>
  );
}
