"use client";

import type { StudentContact } from "@/types/contact";

// ---------------------------------------------------------------------------
// Portal status badge
// ---------------------------------------------------------------------------

interface PortalStatusBadgeProps {
  status: StudentContact["portal_status"];
}

export function PortalStatusBadge({ status }: PortalStatusBadgeProps) {
  if (status === "activated") {
    return (
      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-green-100 text-green-700 border-green-300">
        Portal: Active
      </span>
    );
  }
  if (status === "pending_activation") {
    return (
      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-yellow-100 text-amber-700 border-yellow-300">
        Portal: Pending
      </span>
    );
  }
  return (
    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-muted text-muted-foreground border-border">
      No Portal
    </span>
  );
}
