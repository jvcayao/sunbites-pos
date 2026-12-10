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
    htmlFor?: string;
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
        <FormField
          label="Address Line"
          htmlFor="address-line"
          error={errors.address_line}
        >
          <Textarea
            id="address-line"
            rows={2}
            value={values.address_line ?? ""}
            onChange={(e) => set("address_line", e.target.value)}
          />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="City" htmlFor="city" error={errors.city}>
            <Input
              id="city"
              value={values.city ?? ""}
              onChange={(e) => set("city", e.target.value)}
            />
          </FormField>
          <FormField
            label="Province"
            htmlFor="province"
            error={errors.province}
          >
            <Input
              id="province"
              value={values.province ?? ""}
              onChange={(e) => set("province", e.target.value)}
            />
          </FormField>
          <FormField
            label="Zip Code"
            htmlFor="zip-code"
            error={errors.zip_code}
          >
            <Input
              id="zip-code"
              value={values.zip_code ?? ""}
              onChange={(e) => set("zip_code", e.target.value)}
            />
          </FormField>
        </div>
      </div>
    </section>
  );
}
