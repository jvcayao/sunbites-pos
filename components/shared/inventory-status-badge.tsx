import { Badge } from "@/components/ui/badge";

const STATUS_BADGE_STYLES: Record<string, string> = {
  OK: "bg-green-100 text-green-700 border-green-300",
  LOW: "bg-yellow-100 text-amber-700 border-yellow-300",
  OUT: "bg-red-100 text-destructive border-red-300",
  OVER: "bg-orange-100 text-orange-700 border-orange-300",
};

const STATUS_LABEL: Record<string, string> = {
  OK: "OK ✓",
  LOW: "LOW ⚠",
  OUT: "OUT ✕",
  OVER: "OVER ▲",
};

export function InventoryStatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium ${STATUS_BADGE_STYLES[status] ?? "bg-muted text-muted-foreground"}`}
    >
      {STATUS_LABEL[status] ?? status}
    </Badge>
  );
}
