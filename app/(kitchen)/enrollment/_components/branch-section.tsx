"use client";

import { cn } from "@/lib/utils";

import { SectionCard } from "@/components/shared/section-card";
import { FieldError } from "./field-error";

// ---------------------------------------------------------------------------
// Branch section
// ---------------------------------------------------------------------------

interface BranchSectionProps {
  isAdmin: boolean;
  branches: Array<{ id: number; name: string; slug: string }>;
  branchId: number | null;
  onSelectBranch: (id: number) => void;
  activeBranchName?: string;
  error?: string[] | string;
}

export function BranchSection({
  isAdmin,
  branches,
  branchId,
  onSelectBranch,
  activeBranchName,
  error,
}: BranchSectionProps) {
  return (
    <SectionCard title="Branch">
      {isAdmin ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {branches.map((branch) => (
            <button
              key={branch.id}
              type="button"
              onClick={() => onSelectBranch(branch.id)}
              className={cn(
                "rounded-lg border p-3 text-left text-sm transition-colors",
                branchId === branch.id
                  ? "border-primary bg-primary/5 font-semibold text-primary"
                  : "border-border hover:bg-muted/40",
              )}
            >
              {branch.name}
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm font-medium text-foreground">
          {activeBranchName ?? "No branch selected"}
        </div>
      )}
      <FieldError error={error} />
    </SectionCard>
  );
}
