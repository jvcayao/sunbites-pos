"use client";

interface InfoRowProps {
  label: string;
  value?: string | null;
}

export function InfoRow({ label, value }: InfoRowProps) {
  return (
    <div className="py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-foreground">
        {value || "—"}
      </p>
    </div>
  );
}
