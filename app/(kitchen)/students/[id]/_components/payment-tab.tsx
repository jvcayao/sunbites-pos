"use client";

import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { studentApi } from "@/lib/api/students";
import { studentKeys, studentQueries } from "@/lib/queries/students";
import { cn } from "@/lib/utils";

import { AddSubscriptionPeriodDialog } from "./add-subscription-period-dialog";
import { EditAmountDialog } from "./edit-amount-dialog";
import { monthToNumber } from "./student-detail-screen";
import { VoidPaymentDialog } from "./void-payment-dialog";

import type { MonthlyPayment } from "@/types/student";

// ---------------------------------------------------------------------------
// Payment tab
// ---------------------------------------------------------------------------

interface PaymentTabProps {
  studentId: number;
  canToggle: boolean;
  studentType: string;
}

export function PaymentTab({
  studentId,
  canToggle,
  studentType,
}: PaymentTabProps) {
  const queryClient = useQueryClient();
  const [showAddPeriod, setShowAddPeriod] = useState(false);
  const [editingPayment, setEditingPayment] = useState<MonthlyPayment | null>(
    null,
  );
  const [voidingPayment, setVoidingPayment] = useState<MonthlyPayment | null>(
    null,
  );

  const { data: payments, isLoading } = useQuery(
    studentQueries.payments(studentId),
  );

  const toggleMutation = useMutation({
    mutationFn: (paymentId: number) =>
      studentApi.togglePayment(studentId, paymentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.payments(studentId),
      });
    },
  });

  if (studentType !== "subscription") {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        This student has no monthly subscription fee.
      </p>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-2 mt-4">
        {[1, 2, 3].map((k) => (
          <Skeleton key={k} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (!payments?.length) {
    return (
      <div className="mt-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          No payment records found.
        </p>
        {canToggle && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowAddPeriod(true)}
            >
              + Add Subscription Period
            </Button>
            <AddSubscriptionPeriodDialog
              open={showAddPeriod}
              onClose={() => setShowAddPeriod(false)}
              studentId={studentId}
            />
          </>
        )}
      </div>
    );
  }

  // Group payments by year
  const paymentsByYear = payments.reduce<Record<number, MonthlyPayment[]>>(
    (acc, payment) => {
      const year = payment.year;
      if (!acc[year]) acc[year] = [];
      acc[year].push(payment);
      return acc;
    },
    {},
  );
  const sortedYears = Object.keys(paymentsByYear)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="mt-4 space-y-5">
      {canToggle && (
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowAddPeriod(true)}
          >
            + Add Subscription Period
          </Button>
        </div>
      )}

      {sortedYears.map((year) => (
        <div key={year} className="space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">
            {year}
          </p>
          {paymentsByYear[year].map((payment) => {
            const isPaid = payment.status === "paid";
            const isVoided = payment.status === "voided";
            const isUnpaid = payment.status === "unpaid";

            const paymentDate = new Date(
              payment.year,
              monthToNumber(payment.school_month) - 1,
              1,
            );
            const nowMonth = new Date(
              new Date().getFullYear(),
              new Date().getMonth(),
              1,
            );
            const isVoidable = isPaid && paymentDate >= nowMonth;

            return (
              <div
                key={payment.id}
                className={cn(
                  "flex items-center justify-between rounded-lg border border-border bg-card p-3",
                  isVoided && "opacity-60",
                )}
              >
                <div>
                  <p
                    className={cn(
                      "text-sm font-medium",
                      isVoided && "line-through text-muted-foreground",
                    )}
                  >
                    {payment.school_month_label} {payment.year}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isVoided ? (
                      <>
                        <span className="line-through">₱{payment.amount}</span>
                        {payment.void_reason && (
                          <span className="ml-1">· {payment.void_reason}</span>
                        )}
                      </>
                    ) : (
                      <>
                        ₱{payment.amount}
                        {payment.recorded_at
                          ? ` · Paid ${new Date(payment.recorded_at).toLocaleDateString()}`
                          : ""}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {isVoided ? (
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full border bg-muted text-muted-foreground border-border">
                      Voided
                    </span>
                  ) : (
                    <>
                      <span
                        className={cn(
                          "text-[11px] font-bold px-3 py-1 rounded-full border",
                          isPaid
                            ? "bg-green-100 text-green-700 border-green-300"
                            : "bg-red-100 text-destructive border-red-300",
                        )}
                      >
                        {isPaid ? "Paid" : "Unpaid"}
                      </span>
                      {canToggle && !isVoided && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant={isPaid ? "outline" : "default"}
                            className={isPaid ? "text-muted-foreground" : ""}
                            onClick={() => toggleMutation.mutate(payment.id)}
                            disabled={toggleMutation.isPending}
                          >
                            {isPaid ? "Mark Unpaid" : "Mark as Paid"}
                          </Button>
                          {isUnpaid && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingPayment(payment)}
                            >
                              Edit Amount
                            </Button>
                          )}
                          {isVoidable && canToggle && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setVoidingPayment(payment)}
                            >
                              Void
                            </Button>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}

      <AddSubscriptionPeriodDialog
        open={showAddPeriod}
        onClose={() => setShowAddPeriod(false)}
        studentId={studentId}
      />

      {editingPayment && (
        <EditAmountDialog
          open={editingPayment !== null}
          onClose={() => setEditingPayment(null)}
          studentId={studentId}
          payment={editingPayment}
        />
      )}

      <VoidPaymentDialog
        open={voidingPayment !== null}
        onClose={() => setVoidingPayment(null)}
        studentId={studentId}
        payment={voidingPayment}
      />
    </div>
  );
}
