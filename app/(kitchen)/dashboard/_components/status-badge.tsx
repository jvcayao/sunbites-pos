import { cn } from "@/lib/utils";

const STATUS_CLASSES: Record<string, string> = {
  Working: "bg-green-100 text-green-700 border-green-300",
  Off: "bg-muted text-muted-foreground border-border",
  OnLeave: "bg-blue-100 text-blue-700 border-blue-300",
  Emergency: "bg-red-100 text-red-700 border-red-300",
  OnBreak: "bg-yellow-100 text-amber-700 border-yellow-300",
};

export function StatusBadge({ status }: { status: string }) {
  const cls =
    STATUS_CLASSES[status] ?? "bg-muted text-muted-foreground border-border";
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border",
        cls,
      )}
    >
      {status}
    </span>
  );
}
