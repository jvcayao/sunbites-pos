import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";

import { FieldError } from "./field-error";

interface FormFieldProps {
  label: string;
  /** Associates the Label with its input. create-user/edit-user screens never set this; enrollment and create-announcement do. */
  htmlFor?: string;
  required?: boolean;
  /** create-announcement-screen.tsx only: shows "(optional)" next to the label when not required. */
  showOptionalHint?: boolean;
  /** create-announcement-screen.tsx only: shown below the input when present and there's no error. */
  hint?: string;
  error?: string[] | string;
  /** Forwarded to FieldError's `icon` prop -- see components/shared/field-error.tsx. */
  errorIcon?: boolean;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required,
  showOptionalHint,
  hint,
  error,
  errorIcon,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
        {!required && showOptionalHint && (
          <span className="ml-1 font-normal text-muted-foreground">
            (optional)
          </span>
        )}
      </Label>
      {children}
      {hint && !error && (
        <p className="text-xs text-muted-foreground">{hint}</p>
      )}
      <FieldError error={error} icon={errorIcon} />
    </div>
  );
}
