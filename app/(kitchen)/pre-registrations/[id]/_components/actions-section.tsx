import { Button } from "@/components/ui/button";

import type { PreRegistrationDetail } from "@/types/pre-registration";

interface ActionsSectionProps {
  status: PreRegistrationDetail["status"];
  isPending: boolean;
  isExpired: boolean;
  canEdit: boolean;
  canActOnPending: boolean;
  duplicateWarning: boolean;
  onSave: () => void;
  isSaving: boolean;
  onApprove: () => void;
  isApproving: boolean;
  onReject: () => void;
  isRejecting: boolean;
  onReactivate: () => void;
  isReactivating: boolean;
}

export function ActionsSection({
  status,
  isPending,
  isExpired,
  canEdit,
  canActOnPending,
  duplicateWarning,
  onSave,
  isSaving,
  onApprove,
  isApproving,
  onReject,
  isRejecting,
  onReactivate,
  isReactivating,
}: ActionsSectionProps) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Actions
      </h3>
      <div className="space-y-2">
        {/* Save Changes */}
        {isPending && canEdit && (
          <Button
            className="w-full"
            variant="outline"
            onClick={onSave}
            disabled={isSaving}
          >
            {isSaving ? "Saving…" : "Save Changes"}
          </Button>
        )}

        {/* Approve & Enroll */}
        {isPending && canActOnPending && (
          <Button
            className="w-full"
            onClick={onApprove}
            disabled={isApproving || duplicateWarning}
            title={
              duplicateWarning
                ? "Resolve the duplicate warning before approving"
                : undefined
            }
          >
            {isApproving ? "Approving…" : "Approve & Enroll"}
          </Button>
        )}

        {/* Reject */}
        {isPending && canActOnPending && (
          <Button
            className="w-full"
            variant="destructive"
            onClick={onReject}
            disabled={isRejecting}
          >
            Reject
          </Button>
        )}

        {/* Reactivate */}
        {isExpired && canEdit && (
          <Button
            className="w-full"
            variant="outline"
            onClick={onReactivate}
            disabled={isReactivating}
          >
            {isReactivating ? "Reactivating…" : "Reactivate"}
          </Button>
        )}

        {!isPending && !isExpired && (
          <p className="text-center text-xs text-muted-foreground">
            No actions available for {status} submissions.
          </p>
        )}
      </div>
    </section>
  );
}
