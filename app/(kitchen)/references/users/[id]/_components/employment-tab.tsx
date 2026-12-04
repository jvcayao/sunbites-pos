"use client";

import { InfoRow } from "@/components/shared/info-row";

import type { StaffUser } from "@/types/user";

// ---------------------------------------------------------------------------
// Employment tab
// ---------------------------------------------------------------------------

interface EmploymentTabProps {
  user: StaffUser;
}

export function EmploymentTab({ user }: EmploymentTabProps) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-card p-6">
      <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        <div className="divide-y divide-border">
          <InfoRow label="Position" value={user.position} />
          <InfoRow
            label="Employment Type"
            value={user.employment_type?.replace(/_/g, " ")}
          />
        </div>
        <div className="divide-y divide-border">
          <InfoRow label="Date Hired" value={user.date_hired} />
          <InfoRow
            label="Daily Rate"
            value={user.daily_rate ? `₱${user.daily_rate}` : null}
          />
        </div>
      </div>
    </div>
  );
}
