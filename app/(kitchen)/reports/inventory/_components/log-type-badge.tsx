import { cn } from "@/lib/utils";

const LOG_TYPE_STYLES: Record<string, string> = {
  restock: "bg-green-100 text-green-700 border-green-300",
  sale: "bg-red-100 text-red-700 border-red-300",
  waste: "bg-red-100 text-red-700 border-red-300",
  manual: "bg-muted text-muted-foreground border-border",
};

export function LogTypeBadge({
  type,
  label,
}: {
  type: string;
  label?: string;
}) {
  return (
    <span
      className={cn(
        "text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize",
        LOG_TYPE_STYLES[type] ?? "bg-muted text-muted-foreground border-border",
      )}
    >
      {label ?? type}
    </span>
  );
}
