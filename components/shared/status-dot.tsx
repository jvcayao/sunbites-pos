import { cn } from "@/lib/utils";

export function StatusDot({ isActive }: { isActive: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className={cn(
          "inline-block h-2 w-2 rounded-full",
          isActive ? "bg-green-500" : "bg-muted-foreground/40",
        )}
      />
      <span className={cn("text-sm", !isActive && "text-muted-foreground")}>
        {isActive ? "Active" : "Inactive"}
      </span>
    </span>
  );
}
