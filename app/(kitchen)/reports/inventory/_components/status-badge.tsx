import { cn } from "@/lib/utils";

import type { InventoryReportStatus } from "@/lib/api/reports";

const STATUS_BADGE_MAP: Record<InventoryReportStatus, string> = {
  OUT: "bg-red-100 text-red-700 border-red-300",
  LOW: "bg-yellow-100 text-amber-700 border-yellow-300",
  OK: "bg-green-100 text-green-700 border-green-300",
  OVER: "bg-orange-100 text-orange-700 border-orange-300",
};

const STATUS_LABEL_MAP: Record<InventoryReportStatus, string> = {
  OK: "OK ✓",
  LOW: "LOW ⚠",
  OUT: "OUT ✕",
  OVER: "OVER ▲",
};

export function StatusBadge({ status }: { status: InventoryReportStatus }) {
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border uppercase",
        STATUS_BADGE_MAP[status],
      )}
    >
      {STATUS_LABEL_MAP[status]}
    </span>
  );
}
