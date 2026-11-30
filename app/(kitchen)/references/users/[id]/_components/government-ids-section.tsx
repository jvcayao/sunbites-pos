"use client";

import { Info } from "lucide-react";

import { Input } from "@/components/ui/input";

import { FormField, SectionHeading } from "./user-detail-screen";

import type { EditFormData } from "./user-detail-screen";

// ---------------------------------------------------------------------------
// Government IDs section (edit form)
// ---------------------------------------------------------------------------

interface GovernmentIdsSectionProps {
  editValues: Partial<EditFormData>;
  fieldErrors: Record<string, string[]>;
  onFieldChange: <K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) => void;
}

export function GovernmentIdsSection({
  editValues,
  fieldErrors,
  onFieldChange,
}: GovernmentIdsSectionProps) {
  return (
    <section>
      <SectionHeading>Government IDs</SectionHeading>
      <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          These fields are optional. Fill in when documents are available.
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="SSS Number" error={fieldErrors.sss_number}>
          <Input
            value={editValues.sss_number ?? ""}
            onChange={(e) => onFieldChange("sss_number", e.target.value)}
          />
        </FormField>
        <FormField label="Pag-IBIG Number" error={fieldErrors.pagibig_number}>
          <Input
            value={editValues.pagibig_number ?? ""}
            onChange={(e) => onFieldChange("pagibig_number", e.target.value)}
          />
        </FormField>
        <FormField
          label="PhilHealth Number"
          error={fieldErrors.philhealth_number}
        >
          <Input
            value={editValues.philhealth_number ?? ""}
            onChange={(e) => onFieldChange("philhealth_number", e.target.value)}
          />
        </FormField>
        <FormField label="TIN Number (BIR)" error={fieldErrors.tin_number}>
          <Input
            value={editValues.tin_number ?? ""}
            onChange={(e) => onFieldChange("tin_number", e.target.value)}
          />
        </FormField>
      </div>
    </section>
  );
}
