"use client";

export function DetailSkeleton() {
  return (
    <div className="p-6 space-y-4">
      <div className="h-32 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
