"use client";

import { cn } from "@/lib/utils";

import { PaymentStatusBadge } from "./subscription-report-screen";

import type { SubscriptionReportRow } from "@/lib/api/reports";

function usageCellClass(remaining: number): string {
  if (remaining === 0) return "text-red-600 font-semibold";
  if (remaining <= 5) return "text-amber-600 font-semibold";
  return "text-foreground";
}

interface SubscriptionRowProps {
  row: SubscriptionReportRow;
}

export function SubscriptionRow({ row }: SubscriptionRowProps) {
  const cats = row.subscription_monthly_status.categories;
  const totalRemaining =
    cats.meal.remaining +
    cats.snack.remaining +
    cats.drink.remaining +
    cats.extra.remaining;

  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-2.5">
        <p className="font-medium text-foreground">{row.full_name}</p>
        {row.student_number && (
          <p className="text-xs font-mono text-muted-foreground">
            {row.student_number}
          </p>
        )}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        <p>{row.grade_level}</p>
        {row.section && (
          <p className="text-xs text-muted-foreground">{row.section}</p>
        )}
      </td>
      <td className="px-4 py-2.5">
        <PaymentStatusBadge status={row.payment_status} />
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center",
          usageCellClass(cats.meal.remaining),
        )}
      >
        {cats.meal.used}/{cats.meal.allocated}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center",
          usageCellClass(cats.snack.remaining),
        )}
      >
        {cats.snack.used}/{cats.snack.allocated}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center",
          usageCellClass(cats.drink.remaining),
        )}
      >
        {cats.drink.used}/{cats.drink.allocated}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center",
          usageCellClass(cats.extra.remaining),
        )}
      >
        {cats.extra.used}/{cats.extra.allocated}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center font-semibold",
          usageCellClass(totalRemaining),
        )}
      >
        {totalRemaining}
      </td>
    </tr>
  );
}
