import { Separator } from "@/components/ui/separator";
import { NotificationItem } from "@/components/notification-item";

import type { StaffNotification } from "@/types/staff-notification";

interface NotificationGroupProps {
  group: { label: string; items: StaffNotification[] };
  onCardClick: (notification: StaffNotification) => void;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  isMarkingRead: (id: string) => boolean;
  isDeleting: (id: string) => boolean;
}

export function NotificationGroup({
  group,
  onCardClick,
  onMarkRead,
  onDelete,
  isMarkingRead,
  isDeleting,
}: NotificationGroupProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground/60">
          {group.label}
        </p>
        <Separator className="flex-1" />
      </div>
      <div className="flex flex-col gap-3">
        {group.items.map((n) => (
          <NotificationItem
            key={n.id}
            notification={n}
            variant="card"
            onCardClick={() => onCardClick(n)}
            onMarkRead={(id) => onMarkRead(id)}
            onDelete={(id) => onDelete(id)}
            isMarkingRead={isMarkingRead(n.id)}
            isDeleting={isDeleting(n.id)}
          />
        ))}
      </div>
    </div>
  );
}
