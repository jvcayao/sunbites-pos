import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Stat Card
// ---------------------------------------------------------------------------

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ElementType;
  colorClass: string;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  colorClass,
}: StatCardProps) {
  return (
    <div className={cn("rounded-xl border bg-card p-4", colorClass)}>
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </div>
      <p className="mt-2 text-3xl font-extrabold text-foreground">{value}</p>
    </div>
  );
}
