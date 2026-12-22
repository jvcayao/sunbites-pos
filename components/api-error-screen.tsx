import { ForbiddenScreen } from "@/components/forbidden-screen";
import { isForbiddenError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

interface ApiErrorScreenProps {
  error: unknown;
  fallbackMessage: string;
  className?: string;
}

export function ApiErrorScreen({
  error,
  fallbackMessage,
  className,
}: ApiErrorScreenProps) {
  if (isForbiddenError(error)) {
    return <ForbiddenScreen className={className} />;
  }
  return (
    <p className={cn("text-sm text-destructive", className)}>
      {fallbackMessage}
    </p>
  );
}
