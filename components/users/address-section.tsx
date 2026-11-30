import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface AddressValues {
  address_line?: string;
  city?: string;
  province?: string;
  zip_code?: string;
}

interface AddressSectionProps {
  values: AddressValues;
  set: <K extends keyof AddressValues>(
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

export function AddressSection({
  values,
  set,
  errors,
  FormField,
  SectionHeading,
}: AddressSectionProps) {
  return (
    <section>
      <SectionHeading>Address</SectionHeading>
      <div className="grid grid-cols-1 gap-4">
        <FormField label="Address Line" error={errors.address_line}>
          <Textarea
            rows={2}
            value={values.address_line ?? ""}
            onChange={(e) => set("address_line", e.target.value)}
          />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="City" error={errors.city}>
            <Input
              value={values.city ?? ""}
              onChange={(e) => set("city", e.target.value)}
            />
          </FormField>
          <FormField label="Province" error={errors.province}>
            <Input
              value={values.province ?? ""}
              onChange={(e) => set("province", e.target.value)}
            />
          </FormField>
          <FormField label="Zip Code" error={errors.zip_code}>
            <Input
              value={values.zip_code ?? ""}
              onChange={(e) => set("zip_code", e.target.value)}
            />
          </FormField>
        </div>
      </div>
    </section>
  );
}
