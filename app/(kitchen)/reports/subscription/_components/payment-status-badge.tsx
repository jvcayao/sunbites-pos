import { cn } from "@/lib/utils";

export function PaymentStatusBadge({
  status,
}: {
  status: "paid" | "unpaid" | "not_recorded";
}) {
  const map = {
    paid: "bg-green-100 text-green-700 border-green-300",
    unpaid: "bg-red-100 text-red-700 border-red-300",
    not_recorded: "bg-muted text-muted-foreground border-border",
  };
  const label =
    status === "not_recorded"
      ? "Not Recorded"
      : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border",
        map[status],
      )}
    >
      {label}
    </span>
  );
}
