"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";

interface StatusScreenProps {
  /** Oversized ghost watermark behind the content, e.g. "404" or "403". Omitted for the crash screens — there is no status code to show. */
  code?: string;
  title: string;
  description: string;
  /** Caller-built button(s), so ErrorScreen keeps its own retry/reload logic and ForbiddenScreen keeps its own single link-button. */
  actions: ReactNode;
  className?: string;
  /** ErrorScreen passes "alert" (unexpected failure); not-found/forbidden leave it unset — they are not transient, dynamic alerts. */
  role?: "alert";
}

export function StatusScreen({
  code,
  title,
  description,
  actions,
  className,
  role,
}: StatusScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div
      role={role}
      className={cn(
        "flex min-h-[50vh] flex-col items-center justify-center gap-3 overflow-hidden px-4 py-16 text-center",
        className,
      )}
    >
      <div className="relative flex flex-col items-center gap-3">
        {code && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 left-1/2 z-0 -translate-x-1/2 select-none text-7xl font-extrabold text-primary/10 sm:-top-12 sm:text-9xl"
          >
            {code}
          </span>
        )}
        <Image
          src="/sunbites.png"
          alt="Sunbites logo"
          width={140}
          height={40}
          className="relative z-10"
        />
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="relative z-10 text-lg font-semibold text-foreground"
        >
          {title}
        </h1>
        <p className="relative z-10 max-w-sm text-sm text-muted-foreground">
          {description}
        </p>
        <div className="relative z-10 flex gap-2">{actions}</div>
      </div>
    </div>
  );
}
