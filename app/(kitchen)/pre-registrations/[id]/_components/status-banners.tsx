import { AlertTriangle } from "lucide-react";

import { formatDateOrDash } from "@/lib/format";

import type { PreRegistrationDetail } from "@/types/pre-registration";

interface StatusBannersProps {
  detail: PreRegistrationDetail;
}

export function StatusBanners({ detail }: StatusBannersProps) {
  return (
    <>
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
                ? ` on ${formatDateOrDash(detail.processed_at)}`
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
              ? ` on ${formatDateOrDash(detail.processed_at)}`
              : ""}
          </p>
          {detail.student_number && (
            <p className="mt-0.5 text-sm text-green-700 dark:text-green-400">
              Student number assigned: {detail.student_number}
            </p>
          )}
        </div>
      )}
    </>
  );
}
