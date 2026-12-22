import Link from "next/link";

import { StatusScreen } from "@/components/status-screen";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <StatusScreen
      code="404"
      title="This page doesn't exist"
      description="Check the link, or head back to the dashboard."
      actions={
        <Link
          href="/dashboard"
          className={cn(buttonVariants(), "rounded-full")}
        >
          Back to dashboard
        </Link>
      }
    />
  );
}
