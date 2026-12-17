import type { ReactNode } from "react";

export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-4 border-b border-border pb-2 text-xs font-extrabold uppercase tracking-wider text-primary">
      {children}
    </h2>
  );
}
