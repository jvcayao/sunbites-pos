import type { ReactNode } from "react";

import { Checkbox } from "@/components/ui/checkbox";

import type { Branch } from "@/types/auth";

interface BranchAssignmentSectionProps {
  branches: Branch[];
  isBranchError: boolean;
  selectedBranchIds: number[];
  onToggleBranch: (branchId: number, checked: boolean) => void;
  SectionHeading: (props: { children: ReactNode }) => ReactNode;
}

export function BranchAssignmentSection({
  branches,
  isBranchError,
  selectedBranchIds,
  onToggleBranch,
  SectionHeading,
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
                checked={selectedBranchIds.includes(branch.id)}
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
