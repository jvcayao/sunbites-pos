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

import { FormField, type SetField } from "./form-field";

import type { CreateUserFormData as FormData } from "@/lib/validation/users";

interface AccountSectionProps {
  values: Pick<
    Partial<FormData>,
    "email" | "password" | "password_confirmation" | "role"
  >;
  set: SetField;
  errors: Record<string, string[]>;
  isAdmin: boolean;
}

export function AccountSection({
  values,
  set,
  errors,
  isAdmin,
}: AccountSectionProps) {
  const inputClass = (field: string) =>
    cn(errors[field] && "border-destructive");

  return (
    <section>
      <SectionHeading>Account</SectionHeading>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Email Address"
          htmlFor="email"
          required
          error={errors.email}
        >
          <Input
            id="email"
            type="email"
            autoComplete="off"
            value={values.email ?? ""}
            onChange={(e) => set("email", e.target.value)}
            className={cn("sm:col-span-2", inputClass("email"))}
            aria-invalid={!!errors.email}
          />
        </FormField>
        <FormField
          label="Password"
          htmlFor="password"
          required
          error={errors.password}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={values.password ?? ""}
            onChange={(e) => set("password", e.target.value)}
            className={inputClass("password")}
            aria-invalid={!!errors.password}
          />
        </FormField>
        <FormField
          label="Confirm Password"
          htmlFor="password-confirmation"
          required
          error={errors.password_confirmation}
        >
          <Input
            id="password-confirmation"
            type="password"
            autoComplete="new-password"
            value={values.password_confirmation ?? ""}
            onChange={(e) => set("password_confirmation", e.target.value)}
            className={inputClass("password_confirmation")}
            aria-invalid={!!errors.password_confirmation}
          />
        </FormField>
        <FormField label="Role" htmlFor="role" required error={errors.role}>
          <Select
            value={values.role ?? ""}
            onValueChange={(v) => set("role", v ?? "")}
          >
            <SelectTrigger id="role" aria-invalid={!!errors.role}>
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
