"use client";

import { useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { studentApi } from "@/lib/api/students";
import { cn } from "@/lib/utils";

import type { Order } from "@/types/order";

// ---------------------------------------------------------------------------
// Order History Tab
// ---------------------------------------------------------------------------

interface OrderHistoryTabProps {
  studentId: number;
}

export function OrderHistoryTab({ studentId }: OrderHistoryTabProps) {
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ["student-orders", studentId, page],
    queryFn: () => studentApi.orders(studentId, page),
  });

  if (isLoading) {
    return (
      <div className="space-y-2 mt-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-4 rounded-xl border border-border bg-card p-5">
        <p className="text-sm text-destructive">
          Failed to load order history. Please try again.
        </p>
      </div>
    );
  }

  if (!data?.data.length) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-border p-10 text-center">
        <p className="text-sm text-muted-foreground">No orders yet.</p>
      </div>
    );
  }

  const { meta } = data;

  return (
    <div className="mt-4 space-y-4">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                Receipt
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                Items
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                Method
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                Status
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                Total
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                Date
              </th>
            </tr>
          </thead>
          <tbody>
            {data.data.map((order: Order) => (
              <tr
                key={order.id}
                className="border-b border-border last:border-0"
              >
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                  {order.receipt_number}
                </td>
                <td className="px-4 py-3 text-sm">
                  {order.items
                    ?.map((item) => `${item.name} x${item.quantity}`)
                    .join(", ") ?? "—"}
                </td>
                <td className="px-4 py-3 text-sm">
                  {order.payment_method_label}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                      order.status === "completed"
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700",
                    )}
                  >
                    {order.status === "completed" ? "Completed" : "Voided"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">
                  ₱{Number(order.total).toFixed(2)}
                </td>
                <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                  {new Date(order.created_at).toLocaleDateString("en-PH", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta.last_page > 1 && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => p - 1)}
            disabled={meta.current_page === 1}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {meta.current_page} of {meta.last_page} &middot; {meta.total}{" "}
            orders
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => p + 1)}
            disabled={meta.current_page === meta.last_page}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
