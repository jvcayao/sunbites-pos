import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";

export interface ContactInfoValues {
  phone?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
}

interface ContactInfoSectionProps {
  values: ContactInfoValues;
  set: <K extends keyof ContactInfoValues>(
    key: K,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see personal-info-section.tsx
    value: any,
  ) => void;
  errors: Record<string, string[]>;
  FormField: (props: {
    label: string;
    required?: boolean;
    children: ReactNode;
    error?: string[];
  }) => ReactNode;
  SectionHeading: (props: { children: ReactNode }) => ReactNode;
}

export function ContactInfoSection({
  values,
  set,
  errors,
  FormField,
  SectionHeading,
}: ContactInfoSectionProps) {
  return (
    <section>
      <SectionHeading>Contact Information</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Phone" error={errors.phone}>
          <Input
            type="tel"
            value={values.phone ?? ""}
            onChange={(e) => set("phone", e.target.value)}
          />
        </FormField>
        <FormField
          label="Emergency Contact Name"
          error={errors.emergency_contact_name}
        >
          <Input
            value={values.emergency_contact_name ?? ""}
            onChange={(e) => set("emergency_contact_name", e.target.value)}
          />
        </FormField>
        <FormField
          label="Emergency Contact Phone"
          error={errors.emergency_contact_phone}
        >
          <Input
            type="tel"
            value={values.emergency_contact_phone ?? ""}
            onChange={(e) => set("emergency_contact_phone", e.target.value)}
          />
        </FormField>
        <FormField
          label="Relationship"
          error={errors.emergency_contact_relationship}
        >
          <Input
            value={values.emergency_contact_relationship ?? ""}
            onChange={(e) =>
              set("emergency_contact_relationship", e.target.value)
            }
          />
        </FormField>
      </div>
    </section>
  );
}
