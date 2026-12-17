import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface EmploymentValues {
  position?: string;
  employment_type?: "full_time" | "part_time" | "contractual" | "";
  date_hired?: string;
  daily_rate?: string;
}

interface EmploymentSectionProps {
  values: EmploymentValues;
  set: <K extends keyof EmploymentValues>(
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

export function EmploymentSection({
  values,
  set,
  errors,
  FormField,
  SectionHeading,
}: EmploymentSectionProps) {
  return (
    <section>
      <SectionHeading>Employment</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Position (Job Title)"
          htmlFor="position"
          error={errors.position}
        >
          <Input
            id="position"
            value={values.position ?? ""}
            onChange={(e) => set("position", e.target.value)}
          />
        </FormField>
        <FormField
          label="Employment Type"
          htmlFor="employment-type"
          error={errors.employment_type}
        >
          <Select
            value={values.employment_type ?? ""}
            onValueChange={(v) =>
              set("employment_type", v as EmploymentValues["employment_type"])
            }
          >
            <SelectTrigger id="employment-type">
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full_time">Full Time</SelectItem>
              <SelectItem value="part_time">Part Time</SelectItem>
              <SelectItem value="contractual">Contractual</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        <FormField
          label="Date Hired"
          htmlFor="date-hired"
          error={errors.date_hired}
        >
          <Input
            id="date-hired"
            type="date"
            value={values.date_hired ?? ""}
            onChange={(e) => set("date_hired", e.target.value)}
          />
        </FormField>
        <FormField
          label="Daily Rate (₱)"
          htmlFor="daily-rate"
          error={errors.daily_rate}
        >
          <Input
            id="daily-rate"
            type="number"
            min="0"
            step="0.01"
            value={values.daily_rate ?? ""}
            onChange={(e) => set("daily_rate", e.target.value)}
          />
        </FormField>
      </div>
    </section>
  );
}
