"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, HelpCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { preRegistrationApi } from "@/lib/api/pre-registrations";
import {
  preRegistrationKeys,
  preRegistrationQueries,
} from "@/lib/queries/pre-registrations";
import { useAuthStore } from "@/lib/store/auth";
import { can } from "@/lib/permissions";

import { ActionsSection } from "./actions-section";
import { ContactCard } from "./contact-card";
import { PreRegistrationHeader } from "./pre-registration-header";
import { RejectDialog } from "./reject-dialog";
import { StatusBanners } from "./status-banners";
import { StudentDetailsSection } from "./student-details-section";
import { SubmissionInfoSection } from "./submission-info-section";
import { SubscriptionPeriodSection } from "./subscription-period-section";

import type { ApiError } from "@/types/auth";
import type { PreRegistrationDetail } from "@/types/pre-registration";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

type PreRegStatus = "pending" | "approved" | "rejected" | "expired";

const STATUS_CONFIG: Record<
  PreRegStatus,
  { label: string; icon: React.ElementType; className: string }
> = {
  pending: {
    label: "Pending",
    icon: Clock,
    className:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  },
  approved: {
    label: "Approved",
    icon: CheckCircle2,
    className:
      "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  },
  rejected: {
    label: "Rejected",
    icon: XCircle,
    className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  },
  expired: {
    label: "Expired",
    icon: Clock,
    className: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  },
};

const FALLBACK_STATUS_CONFIG = {
  label: "Unknown",
  icon: HelpCircle,
  className: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

/** Guards against a status value the frontend doesn't recognize (F-56). */
function getStatusConfig(status: PreRegStatus) {
  return STATUS_CONFIG[status] ?? FALLBACK_STATUS_CONFIG;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Edit form state type
// ---------------------------------------------------------------------------

type EditableFields = Pick<
  PreRegistrationDetail,
  | "first_name"
  | "last_name"
  | "grade_level"
  | "section"
  | "birthday"
  | "allergies"
  | "notes"
  | "subscription_start_month"
  | "subscription_start_year"
  | "subscription_end_month"
  | "subscription_end_year"
>;

function buildEditableFields(detail: EditableFields): EditableFields {
  return {
    first_name: detail.first_name,
    last_name: detail.last_name,
    grade_level: detail.grade_level,
    section: detail.section,
    birthday: detail.birthday,
    allergies: detail.allergies,
    notes: detail.notes,
    subscription_start_month: detail.subscription_start_month,
    subscription_start_year: detail.subscription_start_year,
    subscription_end_month: detail.subscription_end_month,
    subscription_end_year: detail.subscription_end_year,
  };
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export function PreRegistrationDetailScreen({ rawId }: { rawId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const id = Number(rawId);

  const user = useAuthStore((s) => s.user);
  const canEdit = can(user, "pre-registrations.edit");
  const canActOnPending = can(user, "pre-registrations.act");

  const [fields, setFields] = useState<EditableFields | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const { data, isLoading, error } = useQuery({
    ...preRegistrationQueries.detail(id),
    enabled: !Number.isNaN(id),
  });

  const detail = data?.data ?? null;
  const isPending = detail?.status === "pending";
  const isExpired = detail?.status === "expired";
  const isEditable = isPending && canEdit;

  // Initialise edit fields once detail loads
  if (detail && fields === null) {
    setFields(buildEditableFields(detail));
  }

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      preRegistrationApi.update(id, payload),
    onSuccess: (res) => {
      toast.success("Changes saved.");
      setFields(buildEditableFields(res.data));
      void queryClient.invalidateQueries({
        queryKey: preRegistrationKeys.detail(id),
      });
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to save changes.");
    },
  });

  const approveMutation = useMutation({
    mutationFn: () => preRegistrationApi.approve(id),
    onSuccess: (res) => {
      toast.success(res.message ?? "Pre-registration approved.");
      router.push(`/students/${res.data.id}`);
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to approve pre-registration.");
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (reason: string) => preRegistrationApi.reject(id, reason),
    onSuccess: () => {
      toast.success("Pre-registration rejected.");
      setRejectDialogOpen(false);
      setRejectionReason("");
      void queryClient.invalidateQueries({
        queryKey: preRegistrationKeys.detail(id),
      });
      void queryClient.invalidateQueries({
        queryKey: preRegistrationKeys.all,
      });
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to reject pre-registration.");
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: () => preRegistrationApi.reactivate(id),
    onSuccess: () => {
      toast.success("Pre-registration reactivated.");
      void queryClient.invalidateQueries({
        queryKey: preRegistrationKeys.detail(id),
      });
      void queryClient.invalidateQueries({
        queryKey: preRegistrationKeys.all,
      });
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to reactivate pre-registration.");
    },
  });

  function handleSave() {
    if (!fields) return;
    const payload: Record<string, unknown> = {};
    Object.entries(fields).forEach(([k, v]) => {
      payload[k] = v ?? null;
    });
    updateMutation.mutate(payload);
  }

  function setField<K extends keyof EditableFields>(
    key: K,
    value: EditableFields[K],
  ) {
    setFields((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  // ---------------------------------------------------------------------------
  // Render states
  // ---------------------------------------------------------------------------

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-xl border bg-card p-12 text-center">
          <p className="text-sm text-muted-foreground">
            Failed to load pre-registration details.
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => router.back()}
          >
            Go back
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading || !fields || !detail) {
    return (
      <div className="space-y-4 p-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  const statusConfig = getStatusConfig(detail.status);
  const StatusIcon = statusConfig.icon;

  return (
    <>
      <div className="p-6">
        {/* Back + header */}
        <PreRegistrationHeader
          detail={detail}
          statusConfig={statusConfig}
          StatusIcon={StatusIcon}
          onBack={() => router.push("/pre-registrations")}
        />

        <StatusBanners detail={detail} />

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left: editable student info */}
          <div className="space-y-6 lg:col-span-2">
            {/* Student Details */}
            <StudentDetailsSection
              firstName={fields.first_name}
              lastName={fields.last_name}
              gradeLevel={fields.grade_level}
              section={fields.section}
              birthday={fields.birthday}
              enrollmentType={detail.enrollment_type}
              allergies={fields.allergies}
              notes={fields.notes}
              isEditable={isEditable}
              onFirstNameChange={(v) => setField("first_name", v)}
              onLastNameChange={(v) => setField("last_name", v)}
              onGradeLevelChange={(v) => setField("grade_level", v)}
              onSectionChange={(v) => setField("section", v)}
              onBirthdayChange={(v) => setField("birthday", v)}
              onAllergiesChange={(v) => setField("allergies", v)}
              onNotesChange={(v) => setField("notes", v)}
            />

            {/* Subscription Period (only for subscription type) */}
            {detail.enrollment_type === "subscription" && (
              <SubscriptionPeriodSection
                startMonth={fields.subscription_start_month}
                startYear={fields.subscription_start_year}
                endMonth={fields.subscription_end_month}
                endYear={fields.subscription_end_year}
                isEditable={isEditable}
                onStartMonthChange={(v) =>
                  setField("subscription_start_month", v)
                }
                onStartYearChange={(v) =>
                  setField("subscription_start_year", v)
                }
                onEndMonthChange={(v) => setField("subscription_end_month", v)}
                onEndYearChange={(v) => setField("subscription_end_year", v)}
              />
            )}

            {/* Contacts */}
            <section className="rounded-xl border bg-card p-5">
              <h3 className="mb-4 text-sm font-semibold text-foreground">
                Contacts
              </h3>
              {detail.contacts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No contacts provided.
                </p>
              ) : (
                <div className="space-y-3">
                  {detail.contacts.map((contact, index) => (
                    <ContactCard key={contact.id ?? index} contact={contact} />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right: meta + actions */}
          <div className="space-y-4">
            {/* Security info */}
            <SubmissionInfoSection
              signatoryName={detail.signatory_name}
              acknowledgedAt={detail.acknowledged_at}
              expiresAt={detail.expires_at}
              recaptchaScore={detail.recaptcha_score}
              submitterIp={detail.submitter_ip}
            />

            {/* Actions */}
            <ActionsSection
              status={detail.status}
              isPending={isPending}
              isExpired={isExpired}
              canEdit={canEdit}
              canActOnPending={canActOnPending}
              duplicateWarning={detail.duplicate_warning}
              onSave={handleSave}
              isSaving={updateMutation.isPending}
              onApprove={() => approveMutation.mutate()}
              isApproving={approveMutation.isPending}
              onReject={() => setRejectDialogOpen(true)}
              isRejecting={rejectMutation.isPending}
              onReactivate={() => reactivateMutation.mutate()}
              isReactivating={reactivateMutation.isPending}
            />
          </div>
        </div>
      </div>

      {/* Reject dialog */}
      <RejectDialog
        open={rejectDialogOpen}
        onOpenChange={setRejectDialogOpen}
        reason={rejectionReason}
        onReasonChange={setRejectionReason}
        onConfirm={() => rejectMutation.mutate(rejectionReason)}
        isPending={rejectMutation.isPending}
      />
    </>
  );
}
