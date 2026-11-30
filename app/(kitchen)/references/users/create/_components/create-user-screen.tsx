"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { branchApi } from "@/lib/api/branches";
import { userApi } from "@/lib/api/users";
import { useAuthStore } from "@/lib/store/auth";

import { AccountSection } from "./account-section";
import { AddressSection } from "@/components/users/address-section";
import { BranchAssignmentSection } from "@/components/users/branch-assignment-section";
import { ContactInfoSection } from "@/components/users/contact-info-section";
import { EmploymentSection } from "@/components/users/employment-section";
import { GovtIdsSection } from "@/components/users/govt-ids-section";
import { PersonalInfoSection } from "@/components/users/personal-info-section";

import type { ApiError } from "@/types/auth";

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const createUserSchema = z
  .object({
    first_name: z.string().min(1, "First name is required"),
    last_name: z.string().min(1, "Last name is required"),
    middle_name: z.string().optional(),
    nickname: z.string().optional(),
    birthday: z.string().optional(),
    gender: z.enum(["male", "female", "other", ""]).optional(),
    civil_status: z
      .enum(["single", "married", "widowed", "separated", ""])
      .optional(),
    phone: z.string().optional(),
    emergency_contact_name: z.string().optional(),
    emergency_contact_phone: z.string().optional(),
    emergency_contact_relationship: z.string().optional(),
    address_line: z.string().optional(),
    city: z.string().optional(),
    province: z.string().optional(),
    zip_code: z.string().optional(),
    position: z.string().optional(),
    employment_type: z
      .enum(["full_time", "part_time", "contractual", ""])
      .optional(),
    date_hired: z.string().optional(),
    daily_rate: z.string().optional(),
    email: z.string().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Minimum 8 characters")
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[0-9]/, "Must contain a number"),
    password_confirmation: z.string().min(1, "Please confirm the password"),
    role: z.string().min(1, "Role is required"),
    branch_ids: z.array(z.number()).optional(),
    sss_number: z.string().optional(),
    pagibig_number: z.string().optional(),
    philhealth_number: z.string().optional(),
    tin_number: z.string().optional(),
  })
  .refine((d) => d.password === d.password_confirmation, {
    message: "Passwords do not match",
    path: ["password_confirmation"],
  });

export type FormData = z.infer<typeof createUserSchema>;

export type SetField = <K extends keyof FormData>(
  key: K,
  value: FormData[K],
) => void;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 border-b border-border pb-2 text-xs font-extrabold uppercase tracking-wider text-primary">
      {children}
    </h2>
  );
}

export function FieldError({ error }: { error?: string[] }) {
  if (!error?.length) return null;
  return (
    <p
      role="alert"
      className="mt-1 flex items-center gap-1 text-xs text-destructive"
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {error[0]}
    </p>
  );
}

export function FormField({
  label,
  required,
  children,
  error,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  error?: string[];
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      <FieldError error={error} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function CreateUserScreen() {
  const viewer = useAuthStore((s) => s.user);
  const isAdmin = viewer?.roles.includes("admin") ?? false;

  const router = useRouter();
  const [values, setValues] = useState<Partial<FormData>>({ branch_ids: [] });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const { data: branches = [], isError: isBranchError } = useQuery({
    queryKey: ["branches"],
    queryFn: branchApi.list,
  });

  const mutation = useMutation({
    mutationFn: userApi.create,
    onSuccess: (user) => {
      router.push(`/references/users/${user.id}`);
    },
    onError: (err: ApiError) => {
      if (err.errors) setFieldErrors(err.errors);
    },
  });

  function set<K extends keyof FormData>(key: K, value: FormData[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function toggleBranch(branchId: number, checked: boolean) {
    setValues((prev) => {
      const ids = prev.branch_ids ?? [];
      return {
        ...prev,
        branch_ids: checked
          ? [...ids, branchId]
          : ids.filter((id) => id !== branchId),
      };
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Normalize undefined string fields to "" so Zod min() errors show our messages
    const normalized = {
      ...values,
      first_name: values.first_name ?? "",
      last_name: values.last_name ?? "",
      email: values.email ?? "",
      password: values.password ?? "",
      password_confirmation: values.password_confirmation ?? "",
      role: values.role ?? "",
    };
    const result = createUserSchema.safeParse(normalized);
    if (!result.success) {
      setFieldErrors(
        result.error.flatten().fieldErrors as Record<string, string[]>,
      );
      toast.error("Please fix the highlighted fields before continuing.");
      return;
    }
    setFieldErrors({});

    const payload = { ...result.data };
    // Strip empty optional enum values
    if (!payload.gender) delete payload.gender;
    if (!payload.civil_status) delete payload.civil_status;
    if (!payload.employment_type) delete payload.employment_type;

    mutation.mutate(payload as Parameters<typeof userApi.create>[0]);
  }

  return (
    <div className="p-6">
      <div className="mx-auto max-w-[720px] space-y-6">
        {/* Page header */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => router.push("/references/users")}
          >
            ← Back to Users
          </Button>
        </div>
        <h1 className="text-xl font-bold text-foreground">
          Create New Staff Account
        </h1>

        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          <PersonalInfoSection
            values={values}
            set={set}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
            ariaInvalidOnRequired
          />

          <ContactInfoSection
            values={values}
            set={set}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <AddressSection
            values={values}
            set={set}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <EmploymentSection
            values={values}
            set={set}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <AccountSection
            values={values}
            set={set}
            errors={fieldErrors}
            isAdmin={isAdmin}
          />

          <GovtIdsSection
            values={values}
            set={set}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <BranchAssignmentSection
            branches={branches}
            isBranchError={isBranchError}
            selectedBranchIds={values.branch_ids ?? []}
            onToggleBranch={toggleBranch}
            SectionHeading={SectionHeading}
          />

          {/* ---- Actions ---- */}
          {mutation.isError && !Object.keys(fieldErrors).length && (
            <p className="text-sm text-destructive">
              {(mutation.error as ApiError)?.message ??
                "An error occurred. Please try again."}
            </p>
          )}
          <div className="flex items-center justify-between border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/references/users")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Creating…" : "Create Staff Account"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
