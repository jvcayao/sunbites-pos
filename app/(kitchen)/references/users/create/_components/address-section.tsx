import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import {
  FormField,
  SectionHeading,
  type FormData,
  type SetField,
} from "./create-user-screen";

interface AddressSectionProps {
  values: Pick<
    Partial<FormData>,
    "address_line" | "city" | "province" | "zip_code"
  >;
  set: SetField;
  errors: Record<string, string[]>;
}

export function AddressSection({ values, set, errors }: AddressSectionProps) {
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
