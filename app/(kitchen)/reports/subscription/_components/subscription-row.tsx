"use client";

import { cn } from "@/lib/utils";

import { PaymentStatusBadge } from "./payment-status-badge";

import type { SubscriptionReportRow } from "@/lib/api/reports";

function usageCellClass(remaining: number): string {
  if (remaining === 0) return "text-red-600 font-semibold";
  if (remaining <= 5) return "text-amber-600 font-semibold";
  return "text-foreground";
}

const FALLBACK_CATEGORY_USAGE = { allocated: 0, used: 0, remaining: 0 };

type CategoryUsage =
  SubscriptionReportRow["subscription_monthly_status"]["categories"]["meal"];

/** Guards against a category missing from the backend response (F-56). */
function getCategoryUsage(
  categories: SubscriptionReportRow["subscription_monthly_status"]["categories"],
  category: keyof SubscriptionReportRow["subscription_monthly_status"]["categories"],
): CategoryUsage {
  return categories[category] ?? FALLBACK_CATEGORY_USAGE;
}

interface SubscriptionRowProps {
  row: SubscriptionReportRow;
}

export function SubscriptionRow({ row }: SubscriptionRowProps) {
  const cats = row.subscription_monthly_status.categories;
  const meal = getCategoryUsage(cats, "meal");
  const snack = getCategoryUsage(cats, "snack");
  const drink = getCategoryUsage(cats, "drink");
  const extra = getCategoryUsage(cats, "extra");
  const totalRemaining =
    meal.remaining + snack.remaining + drink.remaining + extra.remaining;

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
          usageCellClass(meal.remaining),
        )}
      >
        {meal.used}/{meal.allocated}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center",
          usageCellClass(snack.remaining),
        )}
      >
        {snack.used}/{snack.allocated}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center",
          usageCellClass(drink.remaining),
        )}
      >
        {drink.used}/{drink.allocated}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-center",
          usageCellClass(extra.remaining),
        )}
      >
        {extra.used}/{extra.allocated}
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
