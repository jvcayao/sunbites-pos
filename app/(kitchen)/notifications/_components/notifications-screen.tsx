"use client";

import { useState } from "react";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { NotificationDetailSheet } from "@/components/notification-detail-sheet";
import { staffNotificationApi } from "@/lib/api/staff-notifications";
import {
  notificationKeys,
  notificationQueries,
} from "@/lib/queries/notifications";
import { useDeleteNotification } from "@/hooks/use-delete-notification";
import { useMarkNotificationRead } from "@/hooks/use-mark-notification-read";
import { groupByDate } from "@/lib/relative-time";
import { cn } from "@/lib/utils";

import { NotificationGroup } from "./notification-group";
import { NotificationSkeleton } from "./notification-skeleton";

import type { StaffNotification } from "@/types/staff-notification";

type Tab = "all" | "unread";

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function NotificationsScreen() {
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] =
    useState<StaffNotification | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery(notificationQueries.list(50));

  const { data: countData } = useQuery(notificationQueries.unreadCount());

  const unreadCount = countData?.count ?? 0;
  const notifications = data?.data ?? [];

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount });
  }

  const markReadMutation = useMarkNotificationRead([
    notificationKeys.all,
    notificationKeys.unreadCount,
  ]);

  const deleteMutation = useDeleteNotification({
    invalidateKeys: [notificationKeys.all, notificationKeys.unreadCount],
    showErrorToast: true,
    onSettled: () => setSelectedNotification(null),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => staffNotificationApi.markAllRead(),
    onSuccess: () => {
      invalidateAll();
      toast.success("All notifications marked as read.");
    },
  });

  const clearAllMutation = useMutation({
    mutationFn: () =>
      Promise.all(notifications.map((n) => staffNotificationApi.destroy(n.id))),
    onSuccess: () => {
      invalidateAll();
      setClearDialogOpen(false);
      toast.success("All notifications cleared.");
    },
  });

  function handleOpen(notification: StaffNotification) {
    setSelectedNotification(notification);
    if (notification.read_at === null) {
      markReadMutation.mutate(notification.id);
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <NotificationSkeleton />
      </div>
    );
  }

  const displayed =
    activeTab === "unread"
      ? notifications.filter((n) => n.read_at === null)
      : notifications;

  const groups = groupByDate(displayed);

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              aria-label="Mark all notifications as read"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>Mark all read</span>
            </Button>
          )}
          {notifications.length > 0 && (
            <AlertDialog
              open={clearDialogOpen}
              onOpenChange={setClearDialogOpen}
            >
              <AlertDialogTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Clear all notifications"
                  />
                }
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Clear all</span>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all notifications?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete all your notifications. This
                    action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => clearAllMutation.mutate()}
                    disabled={clearAllMutation.isPending}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {clearAllMutation.isPending ? "Clearing…" : "Clear all"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === "all"}
          className={cn(
            "px-3 py-2 text-sm transition-colors",
            activeTab === "all"
              ? "-mb-px border-b-2 border-primary font-semibold text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => setActiveTab("all")}
        >
          All
        </button>
        <button
          role="tab"
          aria-selected={activeTab === "unread"}
          className={cn(
            "flex items-center gap-1.5 px-3 py-2 text-sm transition-colors",
            activeTab === "unread"
              ? "-mb-px border-b-2 border-primary font-semibold text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => setActiveTab("unread")}
        >
          Unread
          {unreadCount > 0 && (
            <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold leading-none text-destructive-foreground">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Empty state */}
      {displayed.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Bell
            className="mb-3 h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-muted-foreground">
            You&apos;re all caught up
          </p>
        </div>
      )}

      {/* Grouped list */}
      {groups.map((group) => (
        <NotificationGroup
          key={group.label}
          group={group}
          onCardClick={handleOpen}
          onMarkRead={(id) => markReadMutation.mutate(id)}
          onDelete={(id) => deleteMutation.mutate(id)}
          isMarkingRead={(id) =>
            markReadMutation.isPending && markReadMutation.variables === id
          }
          isDeleting={(id) =>
            deleteMutation.isPending && deleteMutation.variables === id
          }
        />
      ))}

      {/* Detail sheet */}
      <NotificationDetailSheet
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
        onDelete={(id) => deleteMutation.mutate(id)}
        isDeleting={
          deleteMutation.isPending &&
          deleteMutation.variables === selectedNotification?.id
        }
      />
    </div>
  );
}
