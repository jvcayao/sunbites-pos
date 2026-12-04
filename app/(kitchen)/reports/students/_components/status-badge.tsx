import { cn } from "@/lib/utils";

const STATUS_CLASSES: Record<string, string> = {
  enrolled: "bg-green-100 text-green-700 border-green-300",
  paused: "bg-yellow-100 text-amber-700 border-yellow-300",
  unenrolled: "bg-muted text-muted-foreground border-border",
  banned: "bg-red-100 text-red-700 border-red-300",
  graduated: "bg-blue-100 text-blue-700 border-blue-300",
};

export function StatusBadge({ status }: { status: string }) {
  const cls =
    STATUS_CLASSES[status?.toLowerCase()] ??
    "bg-muted text-muted-foreground border-border";
  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 text-[11px] font-bold capitalize",
        cls,
      )}
    >
      {status}
    </span>
  );
}
