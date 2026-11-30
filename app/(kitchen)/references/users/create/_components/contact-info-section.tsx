import { Input } from "@/components/ui/input";

import {
  FormField,
  SectionHeading,
  type FormData,
  type SetField,
} from "./create-user-screen";

interface ContactInfoSectionProps {
  values: Pick<
    Partial<FormData>,
    | "phone"
    | "emergency_contact_name"
    | "emergency_contact_phone"
    | "emergency_contact_relationship"
  >;
  set: SetField;
  errors: Record<string, string[]>;
}

export function ContactInfoSection({
  values,
  set,
  errors,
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
