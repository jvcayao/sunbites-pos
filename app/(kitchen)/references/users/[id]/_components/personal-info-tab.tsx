"use client";

import { InfoRow } from "@/components/shared/info-row";

import type { StaffUser } from "@/types/user";

// ---------------------------------------------------------------------------
// Personal Info tab
// ---------------------------------------------------------------------------

interface PersonalInfoTabProps {
  user: StaffUser;
}

export function PersonalInfoTab({ user }: PersonalInfoTabProps) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-card p-6">
      <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        <div className="divide-y divide-border">
          <InfoRow label="First Name" value={user.first_name} />
          <InfoRow label="Last Name" value={user.last_name} />
          <InfoRow label="Middle Name" value={user.middle_name} />
          <InfoRow label="Nickname" value={user.nickname} />
          <InfoRow label="Birthday" value={user.birthday} />
        </div>
        <div className="divide-y divide-border">
          <InfoRow label="Gender" value={user.gender} />
          <InfoRow
            label="Civil Status"
            value={user.civil_status?.replace(/_/g, " ")}
          />
          <InfoRow label="Phone" value={user.phone} />
          <InfoRow
            label="Emergency Contact"
            value={user.emergency_contact_name}
          />
          <InfoRow
            label="Emergency Phone"
            value={user.emergency_contact_phone}
          />
        </div>
      </div>
      <div className="mt-2 border-t border-border pt-2">
        <InfoRow
          label="Address"
          value={
            [user.address_line, user.city, user.province, user.zip_code]
              .filter(Boolean)
              .join(", ") || null
          }
        />
      </div>
    </div>
  );
}
