"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import type { StaffNotification } from "@/types/staff-notification";

interface NotificationDetailSheetProps {
  notification: StaffNotification | null;
  onClose: () => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}

export function NotificationDetailSheet({
  notification,
  onClose,
  onDelete,
  isDeleting,
}: NotificationDetailSheetProps) {
  const router = useRouter();

  const isAnnouncement =
    notification?.type === "App\\Notifications\\AnnouncementNotification";

  function handleNavigate() {
    if (!notification) return;
    onClose();
    if (notification.type === "App\\Notifications\\AnnouncementNotification") {
      router.push(`/announcements/${notification.data.announcement_id}`);
    } else {
      router.push(
        `/pre-registrations/${notification.data.pre_registration_id}`,
      );
    }
  }

  return (
    <Sheet open={notification !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        {notification && (
          <div className="px-2 pb-6 space-y-6">
            <SheetHeader>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={cn(
                    "text-[11px] font-bold px-2.5 py-0.5 rounded-full border",
                    isAnnouncement
                      ? "bg-amber-100 text-amber-700 border-amber-300"
                      : "bg-blue-100 text-blue-700 border-blue-300",
                  )}
                >
                  {isAnnouncement ? "Announcement" : "Pre-Registration"}
                </span>
                {notification.read_at === null && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/30">
                    Unread
                  </span>
                )}
              </div>
              <SheetTitle className="text-left">
                {isAnnouncement
                  ? (notification.data.title ?? "Announcement")
                  : "New Pre-Registration"}
              </SheetTitle>
              <SheetDescription className="text-left">
                {new Date(notification.created_at).toLocaleDateString("en-PH", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </SheetDescription>
            </SheetHeader>

            {/* Content */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              {isAnnouncement ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Message
                  </p>
                  <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                    {notification.data.message}
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    From: {notification.data.sender_name}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Student
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    {notification.data.student_name}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground capitalize">
                    {notification.data.enrollment_type} ·{" "}
                    {notification.data.branch_name}
                  </p>
                </>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDelete(notification.id)}
                disabled={isDeleting}
                className="text-destructive border-destructive/40 hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                {isDeleting ? "Deleting…" : "Delete"}
              </Button>
              <Button size="sm" onClick={handleNavigate}>
                <ExternalLink
                  className="h-3.5 w-3.5 mr-1.5"
                  aria-hidden="true"
                />
                {isAnnouncement ? "View Announcement" : "View Pre-Registration"}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
