"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { FormField, SectionHeading } from "./user-detail-screen";

import type { EditFormData } from "./user-detail-screen";

// ---------------------------------------------------------------------------
// Employment section (edit form)
// ---------------------------------------------------------------------------

interface EmploymentSectionProps {
  editValues: Partial<EditFormData>;
  fieldErrors: Record<string, string[]>;
  onFieldChange: <K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) => void;
}

export function EmploymentSection({
  editValues,
  fieldErrors,
  onFieldChange,
}: EmploymentSectionProps) {
  return (
    <section>
      <SectionHeading>Employment</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Position (Job Title)" error={fieldErrors.position}>
          <Input
            value={editValues.position ?? ""}
            onChange={(e) => onFieldChange("position", e.target.value)}
          />
        </FormField>
        <FormField label="Employment Type" error={fieldErrors.employment_type}>
          <Select
            value={editValues.employment_type ?? ""}
            onValueChange={(v) =>
              onFieldChange(
                "employment_type",
                v as EditFormData["employment_type"],
              )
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
        <FormField label="Date Hired" error={fieldErrors.date_hired}>
          <Input
            type="date"
            value={editValues.date_hired ?? ""}
            onChange={(e) => onFieldChange("date_hired", e.target.value)}
          />
        </FormField>
        <FormField label="Daily Rate (₱)" error={fieldErrors.daily_rate}>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={editValues.daily_rate ?? ""}
            onChange={(e) => onFieldChange("daily_rate", e.target.value)}
          />
        </FormField>
      </div>
    </section>
  );
}
