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
import { SectionHeading } from "@/components/shared/section-heading";

import { FormField } from "./form-field";

import type { EditUserFormData as EditFormData } from "@/lib/validation/users";

// ---------------------------------------------------------------------------
// Account section (edit form)
// ---------------------------------------------------------------------------

interface AccountSectionProps {
  isAdmin: boolean;
  editValues: Partial<EditFormData>;
  fieldErrors: Record<string, string[]>;
  onFieldChange: <K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) => void;
}

export function AccountSection({
  isAdmin,
  editValues,
  fieldErrors,
  onFieldChange,
}: AccountSectionProps) {
  const inputClass = (field: string) =>
    cn(fieldErrors[field] && "border-destructive");

  return (
    <section>
      <SectionHeading>Account</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Email Address"
          htmlFor="email"
          required
          error={fieldErrors.email}
        >
          <Input
            id="email"
            type="email"
            value={editValues.email ?? ""}
            onChange={(e) => onFieldChange("email", e.target.value)}
            className={inputClass("email")}
            aria-invalid={!!fieldErrors.email}
          />
        </FormField>
        <FormField
          label="Role"
          htmlFor="role"
          required
          error={fieldErrors.role}
        >
          <Select
            value={editValues.role ?? ""}
            onValueChange={(v) => onFieldChange("role", v ?? "")}
          >
            <SelectTrigger id="role" aria-invalid={!!fieldErrors.role}>
              <SelectValue placeholder="Select role…" />
            </SelectTrigger>
            <SelectContent>
              {isAdmin && <SelectItem value="admin">Admin</SelectItem>}
              <SelectItem value="manager">Manager</SelectItem>
              <SelectItem value="supervisor">Supervisor</SelectItem>
              <SelectItem value="cashier">Cashier</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      </div>
    </section>
  );
}
