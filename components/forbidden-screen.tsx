import Link from "next/link";

import { StatusScreen } from "@/components/status-screen";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ForbiddenScreenProps {
  className?: string;
}

export function ForbiddenScreen({ className }: ForbiddenScreenProps) {
  return (
    <StatusScreen
      code="403"
      title="You don't have access to this"
      description="Your role doesn't allow this page. Ask an admin or manager if this looks wrong."
      actions={
        <Link
          href="/dashboard"
          className={cn(buttonVariants(), "rounded-full")}
        >
          Back to dashboard
        </Link>
      }
      className={className}
    />
  );
}
