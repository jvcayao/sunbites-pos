"use client";

import { InfoRow } from "@/components/shared/info-row";

import type { StaffUser } from "@/types/user";

// ---------------------------------------------------------------------------
// Government IDs tab
// ---------------------------------------------------------------------------

interface GovtIdsTabProps {
  user: StaffUser;
}

export function GovtIdsTab({ user }: GovtIdsTabProps) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-card p-6">
      <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        <div className="divide-y divide-border">
          <InfoRow label="SSS Number" value={user.sss_number} />
          <InfoRow label="Pag-IBIG Number" value={user.pagibig_number} />
        </div>
        <div className="divide-y divide-border">
          <InfoRow label="PhilHealth Number" value={user.philhealth_number} />
          <InfoRow label="TIN Number (BIR)" value={user.tin_number} />
        </div>
      </div>
    </div>
  );
}
