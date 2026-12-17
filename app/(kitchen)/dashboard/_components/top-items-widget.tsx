import { TrendingUp } from "lucide-react";

import type { DashboardData } from "@/lib/api/reports";

// ---------------------------------------------------------------------------
// Top Items Widget
// ---------------------------------------------------------------------------

export function TopItemsWidget({
  items,
}: {
  items: DashboardData["top_items"];
}) {
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <TrendingUp
            className="h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <h2 className="font-semibold text-foreground">Top Items Today</h2>
        </div>
      </div>
      <ol className="divide-y divide-border" aria-label="Top selling items">
        {items.map((item, idx) => (
          <li key={item.id} className="flex items-center gap-3 px-4 py-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
              {idx + 1}
            </span>
            <span className="flex-1 text-sm font-medium text-foreground">
              {item.name}
            </span>
            <span className="text-sm font-bold text-primary">
              {item.quantity_sold} sold
            </span>
          </li>
        ))}
        {items.length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">
            No sales data yet.
          </li>
        )}
      </ol>
    </div>
  );
}
