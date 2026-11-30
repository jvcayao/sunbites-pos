import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

import {
  FormField,
  SectionHeading,
  type FormData,
  type SetField,
} from "./create-user-screen";

interface PersonalInfoSectionProps {
  values: Pick<
    Partial<FormData>,
    | "first_name"
    | "last_name"
    | "middle_name"
    | "nickname"
    | "birthday"
    | "gender"
    | "civil_status"
  >;
  set: SetField;
  errors: Record<string, string[]>;
}

export function PersonalInfoSection({
  values,
  set,
  errors,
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
            aria-invalid={!!errors.first_name}
          />
        </FormField>
        <FormField label="Last Name" required error={errors.last_name}>
          <Input
            value={values.last_name ?? ""}
            onChange={(e) => set("last_name", e.target.value)}
            className={inputClass("last_name")}
            aria-invalid={!!errors.last_name}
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
            onValueChange={(v) => set("gender", v as FormData["gender"])}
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
              set("civil_status", v as FormData["civil_status"])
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
