import type { ReactNode } from "react";

import { Info } from "lucide-react";

import { Input } from "@/components/ui/input";

export interface GovtIdsValues {
  sss_number?: string;
  pagibig_number?: string;
  philhealth_number?: string;
  tin_number?: string;
}

interface GovtIdsSectionProps {
  values: GovtIdsValues;
  set: <K extends keyof GovtIdsValues>(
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

export function GovtIdsSection({
  values,
  set,
  errors,
  FormField,
  SectionHeading,
}: GovtIdsSectionProps) {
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
        <FormField
          label="SSS Number"
          htmlFor="sss-number"
          error={errors.sss_number}
        >
          <Input
            id="sss-number"
            value={values.sss_number ?? ""}
            onChange={(e) => set("sss_number", e.target.value)}
          />
        </FormField>
        <FormField
          label="Pag-IBIG Number"
          htmlFor="pagibig-number"
          error={errors.pagibig_number}
        >
          <Input
            id="pagibig-number"
            value={values.pagibig_number ?? ""}
            onChange={(e) => set("pagibig_number", e.target.value)}
          />
        </FormField>
        <FormField
          label="PhilHealth Number"
          htmlFor="philhealth-number"
          error={errors.philhealth_number}
        >
          <Input
            id="philhealth-number"
            value={values.philhealth_number ?? ""}
            onChange={(e) => set("philhealth_number", e.target.value)}
          />
        </FormField>
        <FormField
          label="TIN Number (BIR)"
          htmlFor="tin-number"
          error={errors.tin_number}
        >
          <Input
            id="tin-number"
            value={values.tin_number ?? ""}
            onChange={(e) => set("tin_number", e.target.value)}
          />
        </FormField>
      </div>
    </section>
  );
}
