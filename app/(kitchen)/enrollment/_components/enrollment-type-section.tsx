"use client";

import { cn } from "@/lib/utils";

import { SectionCard } from "@/components/shared/section-card";
import { FieldError } from "./field-error";

// ---------------------------------------------------------------------------
// Enrollment type section
// ---------------------------------------------------------------------------

const ENROLLMENT_TYPES = [
  {
    value: "subscription",
    label: "Subscription",
    description: "Monthly fee-based enrollment",
  },
  {
    value: "non_subscription",
    label: "Non-Subscription",
    description: "Wallet-only purchases",
  },
] as const;

interface EnrollmentTypeSectionProps {
  studentType: "subscription" | "non_subscription" | null;
  onSelectType: (type: "subscription" | "non_subscription") => void;
  error?: string[] | string;
}

export function EnrollmentTypeSection({
  studentType,
  onSelectType,
  error,
}: EnrollmentTypeSectionProps) {
  return (
    <SectionCard title="Enrollment Type">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ENROLLMENT_TYPES.map((type) => (
          <button
            key={type.value}
            type="button"
            onClick={() => onSelectType(type.value)}
            className={cn(
              "rounded-lg border p-4 text-left transition-colors",
              studentType === type.value
                ? "border-primary bg-primary/5"
                : "border-border hover:bg-muted/40",
            )}
          >
            <p
              className={cn(
                "text-sm font-semibold",
                studentType === type.value ? "text-primary" : "text-foreground",
              )}
            >
              {type.label}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {type.description}
            </p>
          </button>
        ))}
      </div>
      <FieldError error={error} />
    </SectionCard>
  );
}
