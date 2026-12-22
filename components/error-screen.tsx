"use client";

import { Button } from "@/components/ui/button";
import { StatusScreen } from "@/components/status-screen";
import { reloadPage } from "@/lib/browser";

interface Props {
  title: string;
  description: string;
  onRetry: () => void;
  primary?: "retry" | "reload";
  className?: string;
}

export function ErrorScreen({
  title,
  description,
  onRetry,
  primary = "retry",
  className,
}: Props) {
  const retryButton = (
    <Button
      key="retry"
      variant={primary === "retry" ? "default" : "outline"}
      onClick={onRetry}
    >
      Try again
    </Button>
  );
  const reloadButton = (
    <Button
      key="reload"
      variant={primary === "reload" ? "default" : "outline"}
      onClick={reloadPage}
    >
      Reload page
    </Button>
  );

  return (
    <StatusScreen
      role="alert"
      title={title}
      description={description}
      actions={
        primary === "retry"
          ? [retryButton, reloadButton]
          : [reloadButton, retryButton]
      }
      className={className}
    />
  );
}
