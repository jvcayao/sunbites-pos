import { cn } from "@/lib/utils";

interface SummaryCardProps {
  label: string;
  value: string;
  colorClass?: string;
}

export function SummaryCard({ label, value, colorClass }: SummaryCardProps) {
  return (
    <div className={cn("rounded-xl border bg-card p-4", colorClass)}>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-2xl font-extrabold text-foreground">{value}</p>
    </div>
  );
}
