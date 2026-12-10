"use client";

import { useEffect, useRef } from "react";
import { CircleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { reloadPage } from "@/lib/browser";
import { cn } from "@/lib/utils";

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
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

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
    <div
      role="alert"
      className={cn(
        "flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 py-16 text-center",
        className,
      )}
    >
      <CircleAlert className="size-10 text-destructive" />
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-lg font-semibold text-foreground"
      >
        {title}
      </h1>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      <div className="flex gap-2">
        {primary === "retry"
          ? [retryButton, reloadButton]
          : [reloadButton, retryButton]}
      </div>
    </div>
  );
}
