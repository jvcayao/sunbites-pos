"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { preRegistrationApi } from "@/lib/api/pre-registrations";
import { useAuthStore } from "@/lib/store/auth";
import { cn } from "@/lib/utils";

import { ActionsSection } from "./actions-section";
import { ContactCard } from "./contact-card";
import { RejectDialog } from "./reject-dialog";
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

export function formatDate(date: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

interface FormFieldProps {
  label: string;
  children: React.ReactNode;
}

export function FormField({ label, children }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </Label>
      {children}
    </div>
  );
}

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
  const isAdmin = user?.roles.includes("admin") ?? false;
  const isManager = user?.roles.includes("manager") ?? false;
  const isSupervisor = user?.roles.includes("supervisor") ?? false;
  const canEdit = isAdmin || isManager || isSupervisor;
  const canActOnPending = isAdmin || isManager;

  const [fields, setFields] = useState<EditableFields | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["pre-registration", id],
    queryFn: () => preRegistrationApi.show(id),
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
        queryKey: ["pre-registration", id],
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
        queryKey: ["pre-registration", id],
      });
      void queryClient.invalidateQueries({ queryKey: ["pre-registrations"] });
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
        queryKey: ["pre-registration", id],
      });
      void queryClient.invalidateQueries({ queryKey: ["pre-registrations"] });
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

  if (isLoading || !fields) {
    return (
      <div className="space-y-4 p-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (error || !detail) {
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

  const statusConfig = STATUS_CONFIG[detail.status];
  const StatusIcon = statusConfig.icon;

  return (
    <>
      <div className="p-6">
        {/* Back + header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => router.push("/pre-registrations")}
              className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Pre-Registrations
            </button>
            <h2 className="text-xl font-bold text-foreground">
              {detail.first_name} {detail.last_name}
            </h2>
            <p className="text-sm text-muted-foreground">
              Submitted {formatDate(detail.acknowledged_at)} · Expires{" "}
              {formatDate(detail.expires_at)}
            </p>
          </div>

          {/* Status badge */}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize",
              statusConfig.className,
            )}
          >
            <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {statusConfig.label}
          </span>
        </div>

        {/* Duplicate warning */}
        {detail.duplicate_warning && (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-900/20">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Potential duplicate detected
              </p>
              {detail.existing_student_name && (
                <p className="mt-0.5 text-sm text-amber-700 dark:text-amber-400">
                  An existing student named &ldquo;
                  {detail.existing_student_name}&rdquo; was found. Review
                  carefully before approving.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Rejection reason */}
        {detail.status === "rejected" && detail.rejection_reason && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
            <p className="text-sm font-semibold text-red-800 dark:text-red-300">
              Rejection reason
            </p>
            <p className="mt-1 text-sm text-red-700 dark:text-red-400">
              {detail.rejection_reason}
            </p>
            {detail.rejected_by && (
              <p className="mt-1 text-xs text-red-600/70 dark:text-red-500/70">
                Rejected by {detail.rejected_by}
                {detail.processed_at
                  ? ` on ${formatDate(detail.processed_at)}`
                  : ""}
              </p>
            )}
          </div>
        )}

        {/* Approved info */}
        {detail.status === "approved" && detail.approved_by && (
          <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
            <p className="text-sm font-semibold text-green-800 dark:text-green-300">
              Approved by {detail.approved_by}
              {detail.processed_at
                ? ` on ${formatDate(detail.processed_at)}`
                : ""}
            </p>
            {detail.student_number && (
              <p className="mt-0.5 text-sm text-green-700 dark:text-green-400">
                Student number assigned: {detail.student_number}
              </p>
            )}
          </div>
        )}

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
