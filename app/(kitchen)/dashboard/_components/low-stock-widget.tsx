import { AlertTriangle } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

import type { DashboardData } from "@/lib/api/reports";

// ---------------------------------------------------------------------------
// Low Stock Widget
// ---------------------------------------------------------------------------

export function LowStockWidget({
  items,
  totalCount,
}: {
  items: DashboardData["low_stock"];
  totalCount: number;
}) {
  if (items.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50">
      <div className="flex items-center justify-between border-b border-amber-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="h-4 w-4 text-amber-600"
            aria-hidden="true"
          />
          <h2 className="font-semibold text-amber-800">Low Stock Alerts</h2>
        </div>
        <Link
          href="/references/inventory"
          className="text-xs font-medium text-amber-700 hover:underline"
        >
          Manage Inventory
        </Link>
      </div>
      <div className="max-h-80 divide-y divide-amber-200 overflow-y-auto">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between px-4 py-2.5"
          >
            <div>
              <p className="text-sm font-medium text-amber-900">{item.name}</p>
              <p className="text-xs text-amber-700">
                {item.quantity} {item.unit} remaining
              </p>
            </div>
            <span
              className={cn(
                "text-[11px] font-bold px-2 py-0.5 rounded-full border",
                item.status === "out"
                  ? "bg-red-100 text-red-700 border-red-300"
                  : "bg-yellow-100 text-amber-700 border-yellow-300",
              )}
            >
              {item.status === "out" ? "OUT" : "LOW"}
            </span>
          </div>
        ))}
      </div>
      {totalCount > items.length && (
        <div className="border-t border-amber-200 px-4 py-2">
          <Link
            href="/references/inventory"
            className="text-xs font-medium text-amber-700 hover:underline"
          >
            View all ({totalCount})
          </Link>
        </div>
      )}
    </div>
  );
}
