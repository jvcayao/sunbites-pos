import { ArrowLeft } from "lucide-react";

import { formatDateOrDash } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { PreRegistrationDetail } from "@/types/pre-registration";

interface PreRegistrationHeaderProps {
  detail: PreRegistrationDetail;
  statusConfig: { label: string; className: string };
  StatusIcon: React.ElementType;
  onBack: () => void;
}

export function PreRegistrationHeader({
  detail,
  statusConfig,
  StatusIcon,
  onBack,
}: PreRegistrationHeaderProps) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Pre-Registrations
        </button>
        <h2 className="text-xl font-bold text-foreground">
          {detail.first_name} {detail.last_name}
        </h2>
        <p className="text-sm text-muted-foreground">
          Submitted {formatDateOrDash(detail.acknowledged_at)} · Expires{" "}
          {formatDateOrDash(detail.expires_at)}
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
  );
}
