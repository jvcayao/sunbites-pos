import { cn } from "@/lib/utils";

export function StatusBadge({
  status,
}: {
  status: "paid" | "unpaid" | "voided";
}) {
  const map: Record<string, string> = {
    paid: "bg-green-100 text-green-700 border-green-300",
    unpaid: "bg-red-100 text-destructive border-red-300",
    voided: "bg-muted text-muted-foreground border-border",
  };
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border",
        map[status] ?? map.voided,
        status === "voided" && "line-through",
      )}
    >
      {label}
    </span>
  );
}
