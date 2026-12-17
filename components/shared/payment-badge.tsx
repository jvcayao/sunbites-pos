import { cn } from "@/lib/utils";

const PAYMENT_METHOD_STYLES: Record<string, string> = {
  cash: "bg-green-100 text-green-700 border-green-300",
  gcash: "bg-blue-100 text-blue-700 border-blue-300",
  wallet: "bg-purple-100 text-purple-700 border-purple-300",
  subscription: "bg-orange-100 text-orange-700 border-orange-300",
};

export function PaymentBadge({ method }: { method: string | null }) {
  if (!method) return <span className="text-muted-foreground text-xs">—</span>;
  const cls =
    PAYMENT_METHOD_STYLES[method.toLowerCase()] ??
    "bg-muted text-muted-foreground border-border";
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border capitalize",
        cls,
      )}
    >
      {method}
    </span>
  );
}
