"use client";

import { ErrorScreen } from "@/components/error-screen";

interface ErrorProps {
  error: unknown;
  retry: () => void;
}

export default function Error({ retry }: ErrorProps) {
  return (
    <ErrorScreen
      title="This screen stopped working"
      description="An unexpected error stopped this screen from loading. Try again. If it keeps happening, reload the page."
      onRetry={retry}
    />
  );
}
