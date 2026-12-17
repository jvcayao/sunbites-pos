"use client";

import type { StaffUser } from "@/types/user";

// ---------------------------------------------------------------------------
// Branches tab
// ---------------------------------------------------------------------------

interface BranchesTabProps {
  user: StaffUser;
}

export function BranchesTab({ user }: BranchesTabProps) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-card p-6">
      {user.branches.length === 0 ? (
        <p className="text-sm text-muted-foreground">No branches assigned.</p>
      ) : user.roles.includes("admin") ? (
        <p className="text-sm font-medium text-primary">All Branches (Admin)</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {user.branches.map((b) => (
            <span
              key={b.id}
              className="rounded-full bg-muted px-3 py-1.5 text-sm font-medium text-foreground"
            >
              {b.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
