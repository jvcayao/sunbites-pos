"use client";

import { useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { FormField as SharedFormField } from "@/components/shared/form-field";
import { SectionHeading } from "@/components/shared/section-heading";
import { branchQueries } from "@/lib/queries/branches";
import { userApi } from "@/lib/api/users";
import { useAuthStore } from "@/lib/store/auth";
import { can } from "@/lib/permissions";
import {
  createUserSchema,
  type CreateUserFormData as FormData,
} from "@/lib/validation/users";

import { AccountSection } from "./account-section";
import { AddressSection } from "@/components/users/address-section";
import { BranchAssignmentSection } from "@/components/users/branch-assignment-section";
import { ContactInfoSection } from "@/components/users/contact-info-section";
import { EmploymentSection } from "@/components/users/employment-section";
import { GovtIdsSection } from "@/components/users/govt-ids-section";
import { PersonalInfoSection } from "@/components/users/personal-info-section";

import type { ApiError } from "@/types/auth";

export type { FormData };

export type SetField = <K extends keyof FormData>(
  key: K,
  value: FormData[K],
) => void;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export { SectionHeading };

// This screen never set htmlFor/hint and always showed the error icon.
export function FormField(
  props: Omit<ComponentProps<typeof SharedFormField>, "errorIcon">,
) {
  return <SharedFormField {...props} errorIcon />;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function CreateUserScreen() {
  const viewer = useAuthStore((s) => s.user);
  const isAdmin = can(viewer, "users.edit");

  const router = useRouter();
  const [values, setValues] = useState<Partial<FormData>>({ branch_ids: [] });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const { data: branches = [], isError: isBranchError } = useQuery(
    branchQueries.list(),
  );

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
        z.flattenError(result.error).fieldErrors as Record<string, string[]>,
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
