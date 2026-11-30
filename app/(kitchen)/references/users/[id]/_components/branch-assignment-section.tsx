"use client";

import { Checkbox } from "@/components/ui/checkbox";

import { SectionHeading } from "./user-detail-screen";

import type { EditFormData } from "./user-detail-screen";
import type { Branch } from "@/types/auth";

// ---------------------------------------------------------------------------
// Branch Assignment section (edit form)
// ---------------------------------------------------------------------------

interface BranchAssignmentSectionProps {
  branches: Branch[];
  isBranchError: boolean;
  editValues: Partial<EditFormData>;
  onToggleBranch: (branchId: number, checked: boolean) => void;
}

export function BranchAssignmentSection({
  branches,
  isBranchError,
  editValues,
  onToggleBranch,
}: BranchAssignmentSectionProps) {
  return (
    <section>
      <SectionHeading>Branch Assignment</SectionHeading>
      {isBranchError ? (
        <p className="text-sm text-destructive">Failed to load branches.</p>
      ) : branches.length === 0 ? (
        <p className="text-sm text-muted-foreground">Loading branches…</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {branches.map((branch) => (
            <label
              key={branch.id}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/30"
            >
              <Checkbox
                checked={(editValues.branch_ids ?? []).includes(branch.id)}
                onCheckedChange={(checked) =>
                  onToggleBranch(branch.id, !!checked)
                }
              />
              <span className="text-sm font-medium text-foreground">
                {branch.name}
              </span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
