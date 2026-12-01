import { AlertCircle } from "lucide-react";

interface FieldErrorProps {
  error?: string[] | string;
  /** Show the alert icon + role="alert" wrapper. Omit for plain text (user-detail-screen.tsx's shape). */
  icon?: boolean;
}

export function FieldError({ error, icon }: FieldErrorProps) {
  const msg = Array.isArray(error) ? error[0] : error;
  if (!msg) return null;

  if (!icon) {
    return <p className="mt-1 text-xs text-destructive">{msg}</p>;
  }

  return (
    <p
      role="alert"
      className="mt-1 flex items-center gap-1 text-xs text-destructive"
    >
      {/* No aria-* prop here: lucide-react defaults an icon with none to aria-hidden="true", which matches every original caller exactly. */}
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {msg}
    </p>
  );
}
