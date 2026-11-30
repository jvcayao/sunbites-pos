import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface PersonalInfoValues {
  first_name?: string;
  last_name?: string;
  middle_name?: string;
  nickname?: string;
  birthday?: string;
  gender?: "male" | "female" | "other" | "";
  civil_status?: "single" | "married" | "widowed" | "separated" | "";
}

interface PersonalInfoSectionProps {
  values: PersonalInfoValues;
  // The caller's generic setter is typed against its own wider FormData
  // shape; TS can't verify assignability across two different wider types
  // for the same narrowed key set, so the value parameter is intentionally
  // untyped here. Each call site below casts the value to the exact field
  // type it expects.
  set: <K extends keyof PersonalInfoValues>(
    key: K,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
  /**
   * Only the create-user screen set aria-invalid on first_name/last_name
   * before this merge; the edit screen never did. Kept as an explicit,
   * caller-controlled flag (rather than always-on or always-off) so this
   * merge changes neither screen's rendered output -- see F-39, which
   * will resolve the gap properly once FormField/FieldError are unified.
   */
  ariaInvalidOnRequired?: boolean;
}

export function PersonalInfoSection({
  values,
  set,
  errors,
  FormField,
  SectionHeading,
  ariaInvalidOnRequired,
}: PersonalInfoSectionProps) {
  const inputClass = (field: string) =>
    cn(errors[field] && "border-destructive");

  return (
    <section>
      <SectionHeading>Personal Information</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="First Name" required error={errors.first_name}>
          <Input
            value={values.first_name ?? ""}
            onChange={(e) => set("first_name", e.target.value)}
            className={inputClass("first_name")}
            aria-invalid={
              ariaInvalidOnRequired ? !!errors.first_name : undefined
            }
          />
        </FormField>
        <FormField label="Last Name" required error={errors.last_name}>
          <Input
            value={values.last_name ?? ""}
            onChange={(e) => set("last_name", e.target.value)}
            className={inputClass("last_name")}
            aria-invalid={
              ariaInvalidOnRequired ? !!errors.last_name : undefined
            }
          />
        </FormField>
        <FormField label="Middle Name" error={errors.middle_name}>
          <Input
            value={values.middle_name ?? ""}
            onChange={(e) => set("middle_name", e.target.value)}
          />
        </FormField>
        <FormField label="Nickname" error={errors.nickname}>
          <Input
            value={values.nickname ?? ""}
            onChange={(e) => set("nickname", e.target.value)}
          />
        </FormField>
        <FormField label="Birthday" error={errors.birthday}>
          <Input
            type="date"
            value={values.birthday ?? ""}
            onChange={(e) => set("birthday", e.target.value)}
          />
        </FormField>
        <FormField label="Gender" error={errors.gender}>
          <Select
            value={values.gender ?? ""}
            onValueChange={(v) =>
              set("gender", v as PersonalInfoValues["gender"])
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
        <FormField label="Civil Status" error={errors.civil_status}>
          <Select
            value={values.civil_status ?? ""}
            onValueChange={(v) =>
              set("civil_status", v as PersonalInfoValues["civil_status"])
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
