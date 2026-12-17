import { cn } from "@/lib/utils";

import type { FeedbackCategory } from "@/types/feedback";

export const CATEGORY_CONFIG: Record<
  FeedbackCategory,
  { label: string; className: string }
> = {
  FoodQuality: {
    label: "Food Quality",
    className: "bg-orange-100 text-orange-700 border-orange-300",
  },
  Service: {
    label: "Service",
    className: "bg-blue-100 text-blue-700 border-blue-300",
  },
  PortionSize: {
    label: "Portion Size",
    className: "bg-amber-100 text-amber-700 border-amber-300",
  },
  Cleanliness: {
    label: "Cleanliness",
    className: "bg-green-100 text-green-700 border-green-300",
  },
  General: {
    label: "General",
    className: "bg-muted text-muted-foreground border-border",
  },
};

export function CategoryBadge({ category }: { category: FeedbackCategory }) {
  const config = CATEGORY_CONFIG[category] ?? CATEGORY_CONFIG.General;
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border",
        config.className,
      )}
    >
      {config.label}
    </span>
  );
}
