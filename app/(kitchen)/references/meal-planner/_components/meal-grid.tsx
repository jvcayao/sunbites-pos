import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import type { CategoryKey, DayOfWeekKey, MealRow } from "@/types/meal-planner";

interface FieldConfig {
  key: CategoryKey;
  label: string;
  bg: string;
}

const FIELDS: FieldConfig[] = [
  { key: "ulam", label: "Ulam", bg: "bg-orange-50" },
  { key: "vegetables", label: "Vegetables", bg: "bg-green-50" },
  { key: "fruit", label: "Fruit", bg: "bg-blue-50" },
  { key: "soup", label: "Soup", bg: "bg-sky-50" },
  { key: "snacks", label: "Snacks", bg: "bg-purple-50" },
];

interface MealGridProps {
  isError: boolean;
  isLoading: boolean;
  days: DayOfWeekKey[];
  rows: MealRow[];
  canEdit: boolean;
  onUpdateCell: (
    dayKey: DayOfWeekKey,
    field: CategoryKey,
    value: string,
  ) => void;
}

export function MealGrid({
  isError,
  isLoading,
  days,
  rows,
  canEdit,
  onUpdateCell,
}: MealGridProps) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-border">
      {isError ? (
        <p className="p-4 text-sm text-destructive">
          Failed to load meal plan.
        </p>
      ) : (
        <table className="w-full min-w-[800px] border-collapse text-sm">
          <thead>
            <tr className="bg-primary text-primary-foreground">
              <th className="border-b border-primary/20 px-4 py-2 text-left font-semibold">
                Day
              </th>
              {FIELDS.map(({ key, label }) => (
                <th
                  key={key}
                  className="border-b border-primary/20 px-4 py-2 text-left font-semibold"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? days.map((day) => (
                  <tr key={day} className="border-b border-border">
                    <td className="bg-muted px-4 py-2 font-bold capitalize text-primary">
                      {day}
                    </td>
                    {FIELDS.map(({ key }) => (
                      <td key={key} className="px-4 py-2">
                        <Skeleton className="h-6 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={row.day}
                    className="border-b border-border last:border-0"
                  >
                    <td className="bg-muted px-4 py-2 font-bold capitalize text-primary">
                      {row.day_label || row.day}
                    </td>
                    {FIELDS.map(({ key, bg }) => (
                      <td key={key} className={cn(bg, "px-4 py-1.5")}>
                        {canEdit ? (
                          <Input
                            value={row[key] ?? ""}
                            onChange={(e) =>
                              onUpdateCell(row.day, key, e.target.value)
                            }
                            className="h-7 border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
                            aria-label={`${row.day} ${key}`}
                          />
                        ) : (
                          <span>{row[key] ?? ""}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
