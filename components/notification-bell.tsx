"use client";

import { useEffect, useState } from "react";
import { Bell, ExternalLink, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { NotificationPanel } from "@/components/notification-panel";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useEcho } from "@/components/providers/echo-provider";
import { staffNotificationApi } from "@/lib/api/staff-notifications";
import {
  notificationKeys,
  notificationQueries,
} from "@/lib/queries/notifications";
import { useAuthStore } from "@/lib/store/auth";
import { cn } from "@/lib/utils";

import type {
  StaffNotification,
  StaffNotificationListResponse,
} from "@/types/staff-notification";

interface Props {
  className?: string;
}

export function groupByDate(
  items: StaffNotification[],
): { label: string; items: StaffNotification[] }[] {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const startOfYesterday = new Date(startOfToday.getTime() - 86_400_000);
  return [
    {
      label: "Today",
      items: items.filter((n) => new Date(n.created_at) >= startOfToday),
    },
    {
      label: "Yesterday",
      items: items.filter(
        (n) =>
          new Date(n.created_at) >= startOfYesterday &&
          new Date(n.created_at) < startOfToday,
      ),
    },
    {
      label: "Earlier",
      items: items.filter((n) => new Date(n.created_at) < startOfYesterday),
    },
  ].filter((g) => g.items.length > 0);
}

// ---------------------------------------------------------------------------
// Detail Sheet
// ---------------------------------------------------------------------------

interface DetailSheetProps {
  notification: StaffNotification | null;
  onClose: () => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}

function NotificationDetailSheet({
  notification,
  onClose,
  onDelete,
  isDeleting,
}: DetailSheetProps) {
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

// ---------------------------------------------------------------------------
// Bell
// ---------------------------------------------------------------------------

export function NotificationBell({ className }: Props) {
  const [open, setOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] =
    useState<StaffNotification | null>(null);
  const queryClient = useQueryClient();
  const echo = useEcho();
  const user = useAuthStore((s) => s.user);

  const { data } = useQuery({
    ...notificationQueries.unreadCount(),
    enabled: !!user,
  });

  const unreadCount = data?.count ?? 0;

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount });
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => staffNotificationApi.destroy(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prev = queryClient.getQueryData(notificationKeys.all) as
        StaffNotificationListResponse | undefined;
      queryClient.setQueryData(
        notificationKeys.all,
        (old: StaffNotificationListResponse | undefined) => ({
          ...old,
          data: old?.data?.filter((n: StaffNotification) => n.id !== id),
        }),
      );
      return { prev };
    },
    onError: (
      _err: unknown,
      _id: string,
      ctx: { prev: StaffNotificationListResponse | undefined } | undefined,
    ) => {
      if (ctx?.prev) queryClient.setQueryData(notificationKeys.all, ctx.prev);
    },
    onSettled: () => {
      invalidateAll();
      setSelectedNotification(null);
    },
  });

  useEffect(() => {
    if (!echo || !user) return;
    const channel = echo
      .private(`staff.${user.id}`)
      .listen("AnnouncementNotification", () => {
        queryClient.invalidateQueries({
          queryKey: notificationKeys.unreadCount,
        });
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      })
      .listen("PreRegistrationNotification", () => {
        queryClient.invalidateQueries({
          queryKey: notificationKeys.unreadCount,
        });
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      });
    return () => {
      channel.stopListening("AnnouncementNotification");
      channel.stopListening("PreRegistrationNotification");
    };
  }, [echo, user, queryClient]);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label={
                unreadCount > 0
                  ? `${unreadCount} unread notifications`
                  : "Notifications"
              }
              className={cn(
                "relative flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-muted",
                className,
              )}
            />
          }
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-0.5 text-[10px] font-bold text-destructive-foreground"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-[380px] p-0">
          <NotificationPanel
            onClose={() => setOpen(false)}
            onItemSelect={(n) => {
              setSelectedNotification(n);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>

      <NotificationDetailSheet
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
        onDelete={(id) => deleteMutation.mutate(id)}
        isDeleting={
          deleteMutation.isPending &&
          deleteMutation.variables === selectedNotification?.id
        }
      />
    </>
  );
}
