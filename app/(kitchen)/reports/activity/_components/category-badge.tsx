import { cn } from "@/lib/utils";

const CATEGORY_CLASSES: Record<string, string> = {
  auth: "bg-blue-100 text-blue-700 border-blue-300",
  pos: "bg-green-100 text-green-700 border-green-300",
  students: "bg-orange-100 text-orange-700 border-orange-300",
  wallet: "bg-purple-100 text-purple-700 border-purple-300",
  payments: "bg-yellow-100 text-amber-700 border-yellow-300",
  menu: "bg-pink-100 text-pink-700 border-pink-300",
  inventory: "bg-muted text-muted-foreground border-border",
  users: "bg-red-100 text-red-700 border-red-300",
};

export function CategoryBadge({ category }: { category: string }) {
  const cls =
    CATEGORY_CLASSES[category?.toLowerCase()] ??
    "bg-muted text-muted-foreground border-border";
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border capitalize",
        cls,
      )}
    >
      {category}
    </span>
  );
}
