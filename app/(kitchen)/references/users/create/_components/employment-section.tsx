import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  FormField,
  SectionHeading,
  type FormData,
  type SetField,
} from "./create-user-screen";

interface EmploymentSectionProps {
  values: Pick<
    Partial<FormData>,
    "position" | "employment_type" | "date_hired" | "daily_rate"
  >;
  set: SetField;
  errors: Record<string, string[]>;
}

export function EmploymentSection({
  values,
  set,
  errors,
}: EmploymentSectionProps) {
  return (
    <section>
      <SectionHeading>Employment</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Position (Job Title)" error={errors.position}>
          <Input
            value={values.position ?? ""}
            onChange={(e) => set("position", e.target.value)}
          />
        </FormField>
        <FormField label="Employment Type" error={errors.employment_type}>
          <Select
            value={values.employment_type ?? ""}
            onValueChange={(v) =>
              set("employment_type", v as FormData["employment_type"])
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full_time">Full Time</SelectItem>
              <SelectItem value="part_time">Part Time</SelectItem>
              <SelectItem value="contractual">Contractual</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Date Hired" error={errors.date_hired}>
          <Input
            type="date"
            value={values.date_hired ?? ""}
            onChange={(e) => set("date_hired", e.target.value)}
          />
        </FormField>
        <FormField label="Daily Rate (₱)" error={errors.daily_rate}>
          <Input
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
