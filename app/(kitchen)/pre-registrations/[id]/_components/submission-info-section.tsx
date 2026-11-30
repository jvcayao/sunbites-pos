import { cn } from "@/lib/utils";

import { formatDate } from "./pre-registration-detail-screen";

import type { PreRegistrationDetail } from "@/types/pre-registration";

interface SubmissionInfoSectionProps {
  signatoryName: string;
  acknowledgedAt: string;
  expiresAt: string;
  recaptchaScore: PreRegistrationDetail["recaptcha_score"];
  submitterIp: string | null;
}

export function SubmissionInfoSection({
  signatoryName,
  acknowledgedAt,
  expiresAt,
  recaptchaScore,
  submitterIp,
}: SubmissionInfoSectionProps) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Submission Info
      </h3>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Signatory</dt>
          <dd className="text-right font-medium text-foreground">
            {signatoryName}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Submitted</dt>
          <dd className="text-right font-medium text-foreground">
            {formatDate(acknowledgedAt)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Expires</dt>
          <dd className="text-right font-medium text-foreground">
            {formatDate(expiresAt)}
          </dd>
        </div>
        {recaptchaScore !== null && (
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">reCAPTCHA</dt>
            <dd
              className={cn(
                "text-right font-medium",
                Number(recaptchaScore) >= 0.7
                  ? "text-green-700 dark:text-green-400"
                  : "text-amber-700 dark:text-amber-400",
              )}
            >
              {recaptchaScore}
            </dd>
          </div>
        )}
        {submitterIp && (
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">IP</dt>
            <dd className="text-right font-mono text-xs text-foreground">
              {submitterIp}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
