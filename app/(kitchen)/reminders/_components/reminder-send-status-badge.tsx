import { isAllSent } from "./reminder-helpers";

import type { EligibleParent } from "@/types/reminder";

export function ReminderSendStatusBadge({
  parent,
}: {
  parent: EligibleParent;
}) {
  const allSent = isAllSent(parent);
  const partiallySent = !allSent && parent.total_send_count > 0;

  if (allSent) {
    return (
      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-green-100 text-green-700 border-green-300">
        All Sent ✓
      </span>
    );
  }
  if (partiallySent) {
    return (
      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-amber-100 text-amber-700 border-amber-300">
        Partial ({parent.total_send_count}×)
      </span>
    );
  }
  return (
    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-muted text-muted-foreground border-border">
      Unsent
    </span>
  );
}
