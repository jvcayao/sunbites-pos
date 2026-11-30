"use client";

import { Button } from "@/components/ui/button";

import { AccountSection } from "./account-section";
import { AddressSection } from "./address-section";
import { BranchAssignmentSection } from "./branch-assignment-section";
import { ContactInfoSection } from "./contact-info-section";
import { EmploymentSection } from "./employment-section";
import { GovernmentIdsSection } from "./government-ids-section";
import { PersonalInfoSection } from "./personal-info-section";

import type { EditFormData } from "./user-detail-screen";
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
            editValues={editValues}
            fieldErrors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <ContactInfoSection
            editValues={editValues}
            fieldErrors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <AddressSection
            editValues={editValues}
            fieldErrors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <EmploymentSection
            editValues={editValues}
            fieldErrors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <AccountSection
            isAdmin={isAdmin}
            editValues={editValues}
            fieldErrors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <GovernmentIdsSection
            editValues={editValues}
            fieldErrors={fieldErrors}
            onFieldChange={onFieldChange}
          />

          <BranchAssignmentSection
            branches={branches}
            isBranchError={isBranchError}
            editValues={editValues}
            onToggleBranch={onToggleBranch}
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
