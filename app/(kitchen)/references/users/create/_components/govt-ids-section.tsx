import { Info } from "lucide-react";

import { Input } from "@/components/ui/input";

import {
  FormField,
  SectionHeading,
  type FormData,
  type SetField,
} from "./create-user-screen";

interface GovtIdsSectionProps {
  values: Pick<
    Partial<FormData>,
    "sss_number" | "pagibig_number" | "philhealth_number" | "tin_number"
  >;
  set: SetField;
  errors: Record<string, string[]>;
}

export function GovtIdsSection({ values, set, errors }: GovtIdsSectionProps) {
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
        <FormField label="SSS Number" error={errors.sss_number}>
          <Input
            value={values.sss_number ?? ""}
            onChange={(e) => set("sss_number", e.target.value)}
          />
        </FormField>
        <FormField label="Pag-IBIG Number" error={errors.pagibig_number}>
          <Input
            value={values.pagibig_number ?? ""}
            onChange={(e) => set("pagibig_number", e.target.value)}
          />
        </FormField>
        <FormField label="PhilHealth Number" error={errors.philhealth_number}>
          <Input
            value={values.philhealth_number ?? ""}
            onChange={(e) => set("philhealth_number", e.target.value)}
          />
        </FormField>
        <FormField label="TIN Number (BIR)" error={errors.tin_number}>
          <Input
            value={values.tin_number ?? ""}
            onChange={(e) => set("tin_number", e.target.value)}
          />
        </FormField>
      </div>
    </section>
  );
}
