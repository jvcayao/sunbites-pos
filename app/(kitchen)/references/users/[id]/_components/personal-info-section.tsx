"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { FormField, SectionHeading } from "./user-detail-screen";

import type { EditFormData } from "./user-detail-screen";

// ---------------------------------------------------------------------------
// Personal Information section (edit form)
// ---------------------------------------------------------------------------

interface PersonalInfoSectionProps {
  editValues: Partial<EditFormData>;
  fieldErrors: Record<string, string[]>;
  onFieldChange: <K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) => void;
}

export function PersonalInfoSection({
  editValues,
  fieldErrors,
  onFieldChange,
}: PersonalInfoSectionProps) {
  const inputClass = (field: string) =>
    cn(fieldErrors[field] && "border-destructive");

  return (
    <section>
      <SectionHeading>Personal Information</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="First Name" required error={fieldErrors.first_name}>
          <Input
            value={editValues.first_name ?? ""}
            onChange={(e) => onFieldChange("first_name", e.target.value)}
            className={inputClass("first_name")}
          />
        </FormField>
        <FormField label="Last Name" required error={fieldErrors.last_name}>
          <Input
            value={editValues.last_name ?? ""}
            onChange={(e) => onFieldChange("last_name", e.target.value)}
            className={inputClass("last_name")}
          />
        </FormField>
        <FormField label="Middle Name" error={fieldErrors.middle_name}>
          <Input
            value={editValues.middle_name ?? ""}
            onChange={(e) => onFieldChange("middle_name", e.target.value)}
          />
        </FormField>
        <FormField label="Nickname" error={fieldErrors.nickname}>
          <Input
            value={editValues.nickname ?? ""}
            onChange={(e) => onFieldChange("nickname", e.target.value)}
          />
        </FormField>
        <FormField label="Birthday" error={fieldErrors.birthday}>
          <Input
            type="date"
            value={editValues.birthday ?? ""}
            onChange={(e) => onFieldChange("birthday", e.target.value)}
          />
        </FormField>
        <FormField label="Gender" error={fieldErrors.gender}>
          <Select
            value={editValues.gender ?? ""}
            onValueChange={(v) =>
              onFieldChange("gender", v as EditFormData["gender"])
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Civil Status" error={fieldErrors.civil_status}>
          <Select
            value={editValues.civil_status ?? ""}
            onValueChange={(v) =>
              onFieldChange("civil_status", v as EditFormData["civil_status"])
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="single">Single</SelectItem>
              <SelectItem value="married">Married</SelectItem>
              <SelectItem value="widowed">Widowed</SelectItem>
              <SelectItem value="separated">Separated</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      </div>
    </section>
  );
}
