import { AlertTriangle, CheckSquare, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { isAllSent, uniqueStudentNames } from "./reminder-helpers";
import { ReminderSendStatusBadge } from "./reminder-send-status-badge";

import type { EligibleParent } from "@/types/reminder";

interface ReminderRowProps {
  parent: EligibleParent;
  canSend: boolean;
  isSelected: boolean;
  onToggleSelect: (parent: EligibleParent) => void;
  onView: (parent: EligibleParent) => void;
}

export function ReminderRow({
  parent,
  canSend,
  isSelected,
  onToggleSelect,
  onView,
}: ReminderRowProps) {
  const allSent = isAllSent(parent);
  return (
    <tr
      className={cn(
        "border-b border-border transition-colors",
        allSent ? "opacity-50" : "hover:bg-muted/30",
        isSelected && "bg-primary/5",
      )}
    >
      {canSend && (
        <td className="px-4 py-3">
          <button
            type="button"
            aria-label={
              isSelected
                ? `Deselect ${parent.full_name}`
                : `Select ${parent.full_name}`
            }
            onClick={() => onToggleSelect(parent)}
            disabled={allSent}
            className={cn(
              "text-primary",
              allSent && "cursor-not-allowed opacity-40",
            )}
          >
            {isSelected ? (
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Square className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </td>
      )}
      <td className="px-4 py-3 font-medium">
        <div className="flex items-center gap-1.5">
          {parent.has_overdue && (
            <AlertTriangle
              className="h-3.5 w-3.5 text-destructive shrink-0"
              aria-label="Has overdue payments"
            />
          )}
          {parent.full_name}
        </div>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{parent.email}</td>
      <td className="px-4 py-3 text-muted-foreground">
        {uniqueStudentNames(parent)}
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        {parent.unpaid_periods.length} unpaid
      </td>
      <td className="px-4 py-3">
        <ReminderSendStatusBadge parent={parent} />
      </td>
      <td className="px-4 py-3">
        <Button variant="ghost" size="sm" onClick={() => onView(parent)}>
          View
        </Button>
      </td>
    </tr>
  );
}
