"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { FormField, SectionHeading } from "./user-detail-screen";

import type { EditFormData } from "./user-detail-screen";

// ---------------------------------------------------------------------------
// Address section (edit form)
// ---------------------------------------------------------------------------

interface AddressSectionProps {
  editValues: Partial<EditFormData>;
  fieldErrors: Record<string, string[]>;
  onFieldChange: <K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) => void;
}

export function AddressSection({
  editValues,
  fieldErrors,
  onFieldChange,
}: AddressSectionProps) {
  return (
    <section>
      <SectionHeading>Address</SectionHeading>
      <div className="grid grid-cols-1 gap-4">
        <FormField label="Address Line" error={fieldErrors.address_line}>
          <Textarea
            rows={2}
            value={editValues.address_line ?? ""}
            onChange={(e) => onFieldChange("address_line", e.target.value)}
          />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="City" error={fieldErrors.city}>
            <Input
              value={editValues.city ?? ""}
              onChange={(e) => onFieldChange("city", e.target.value)}
            />
          </FormField>
          <FormField label="Province" error={fieldErrors.province}>
            <Input
              value={editValues.province ?? ""}
              onChange={(e) => onFieldChange("province", e.target.value)}
            />
          </FormField>
          <FormField label="Zip Code" error={fieldErrors.zip_code}>
            <Input
              value={editValues.zip_code ?? ""}
              onChange={(e) => onFieldChange("zip_code", e.target.value)}
            />
          </FormField>
        </div>
      </div>
    </section>
  );
}
