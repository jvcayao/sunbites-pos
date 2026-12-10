"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { AccountSection } from "./account-section";
import { AddressSection } from "@/components/users/address-section";
import { BranchAssignmentSection } from "@/components/users/branch-assignment-section";
import { ContactInfoSection } from "@/components/users/contact-info-section";
import { EmploymentSection } from "@/components/users/employment-section";
import { GovtIdsSection } from "@/components/users/govt-ids-section";
import { PersonalInfoSection } from "@/components/users/personal-info-section";

import type { EditUserFormData as EditFormData } from "@/lib/validation/users";
import type { Branch } from "@/types/auth";
import type { StaffUser } from "@/types/user";

// ---------------------------------------------------------------------------
// Edit User Form
// ---------------------------------------------------------------------------

interface EditUserFormProps {
  user: StaffUser;
  isAdmin: boolean;
  editValues: Partial<EditFormData>;
  fieldErrors: Record<string, string[]>;
  branches: Branch[];
  isBranchError: boolean;
  onFieldChange: <K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) => void;
  onToggleBranch: (branchId: number, checked: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  isSaving: boolean;
  isSubmitError: boolean;
  submitErrorMessage?: string;
  FormField: (props: {
    label: string;
    required?: boolean;
    children: ReactNode;
    error?: string[];
  }) => ReactNode;
  SectionHeading: (props: { children: ReactNode }) => ReactNode;
}

export function EditUserForm({
  user,
  isAdmin,
  editValues,
  fieldErrors,
  branches,
  isBranchError,
  onFieldChange,
  onToggleBranch,
  onSubmit,
  onCancel,
  isSaving,
  isSubmitError,
  submitErrorMessage,
  FormField,
  SectionHeading,
}: EditUserFormProps) {
  return (
    <div className="p-6">
      <div className="mx-auto max-w-[720px] space-y-6">
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            ← Back to Profile
          </Button>
        </div>
        <h1 className="text-xl font-bold text-foreground">
          Edit {user.full_name}
        </h1>

        <form onSubmit={onSubmit} noValidate className="space-y-8">
          <PersonalInfoSection
            values={editValues}
            set={onFieldChange}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <ContactInfoSection
            values={editValues}
            set={onFieldChange}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <AddressSection
            values={editValues}
            set={onFieldChange}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <EmploymentSection
            values={editValues}
            set={onFieldChange}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <AccountSection
            isAdmin={isAdmin}
            editValues={editValues}
            fieldErrors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <GovtIdsSection
            values={editValues}
            set={onFieldChange}
            errors={fieldErrors}
            FormField={FormField}
            SectionHeading={SectionHeading}
          />

          <BranchAssignmentSection
            branches={branches}
            isBranchError={isBranchError}
            selectedBranchIds={editValues.branch_ids ?? []}
            onToggleBranch={onToggleBranch}
            SectionHeading={SectionHeading}
          />

          {/* Submit */}
          {isSubmitError && !Object.keys(fieldErrors).length && (
            <p className="text-sm text-destructive">
              {submitErrorMessage ?? "An error occurred. Please try again."}
            </p>
          )}
          <div className="flex items-center justify-between border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
