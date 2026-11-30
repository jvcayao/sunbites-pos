"use client";

import { Input } from "@/components/ui/input";

import { FormField, SectionHeading } from "./user-detail-screen";

import type { EditFormData } from "./user-detail-screen";

// ---------------------------------------------------------------------------
// Contact Information section (edit form)
// ---------------------------------------------------------------------------

interface ContactInfoSectionProps {
  editValues: Partial<EditFormData>;
  fieldErrors: Record<string, string[]>;
  onFieldChange: <K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) => void;
}

export function ContactInfoSection({
  editValues,
  fieldErrors,
  onFieldChange,
}: ContactInfoSectionProps) {
  return (
    <section>
      <SectionHeading>Contact Information</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Phone" error={fieldErrors.phone}>
          <Input
            type="tel"
            value={editValues.phone ?? ""}
            onChange={(e) => onFieldChange("phone", e.target.value)}
          />
        </FormField>
        <FormField
          label="Emergency Contact Name"
          error={fieldErrors.emergency_contact_name}
        >
          <Input
            value={editValues.emergency_contact_name ?? ""}
            onChange={(e) =>
              onFieldChange("emergency_contact_name", e.target.value)
            }
          />
        </FormField>
        <FormField
          label="Emergency Contact Phone"
          error={fieldErrors.emergency_contact_phone}
        >
          <Input
            type="tel"
            value={editValues.emergency_contact_phone ?? ""}
            onChange={(e) =>
              onFieldChange("emergency_contact_phone", e.target.value)
            }
          />
        </FormField>
        <FormField
          label="Relationship"
          error={fieldErrors.emergency_contact_relationship}
        >
          <Input
            value={editValues.emergency_contact_relationship ?? ""}
            onChange={(e) =>
              onFieldChange("emergency_contact_relationship", e.target.value)
            }
          />
        </FormField>
      </div>
    </section>
  );
}
