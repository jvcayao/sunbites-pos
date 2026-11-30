"use client";

import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { groupByDate } from "@/components/notification-bell";
import { NotificationItem } from "@/components/notification-item";
import { staffNotificationApi } from "@/lib/api/staff-notifications";

import type {
  StaffNotification,
  StaffNotificationListResponse,
} from "@/types/staff-notification";

export function NotificationPanel({
  onClose,
  onItemSelect,
}: {
  onClose: () => void;
  onItemSelect: (n: StaffNotification) => void;
}) {
  const queryClient = useQueryClient();

  const { data: listData, isLoading } = useQuery({
    queryKey: ["staff-notifications"],
    queryFn: () => staffNotificationApi.list({ per_page: 20 }),
  });

  const { data: countData } = useQuery({
    queryKey: ["staff-unread-count"],
    queryFn: () => staffNotificationApi.unreadCount(),
  });

  const unreadCount = countData?.count ?? 0;
  const notifications = listData?.data ?? [];

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["staff-notifications"] });
    queryClient.invalidateQueries({ queryKey: ["staff-unread-count"] });
  }

  const markReadMutation = useMutation({
    mutationFn: (id: string) => staffNotificationApi.markRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["staff-notifications"] });
      const prev = queryClient.getQueryData(["staff-notifications"]) as
        | StaffNotificationListResponse
        | undefined;
      queryClient.setQueryData(
        ["staff-notifications"],
        (old: StaffNotificationListResponse | undefined) => ({
          ...old,
          data: old?.data?.map((n: StaffNotification) =>
            n.id === id ? { ...n, read_at: new Date().toISOString() } : n,
          ),
        }),
      );
      return { prev };
    },
    onError: (
      _err: unknown,
      _id: string,
      ctx: { prev: StaffNotificationListResponse | undefined } | undefined,
    ) => {
      if (ctx?.prev)
        queryClient.setQueryData(["staff-notifications"], ctx.prev);
    },
    onSettled: () => invalidateAll(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => staffNotificationApi.destroy(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["staff-notifications"] });
      const prev = queryClient.getQueryData(["staff-notifications"]) as
        | StaffNotificationListResponse
        | undefined;
      queryClient.setQueryData(
        ["staff-notifications"],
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
      if (ctx?.prev)
        queryClient.setQueryData(["staff-notifications"], ctx.prev);
    },
    onSettled: () => invalidateAll(),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => staffNotificationApi.markAllRead(),
    onSuccess: () => invalidateAll(),
  });

  function handleOpen(n: StaffNotification) {
    if (n.read_at === null) {
      markReadMutation.mutate(n.id);
    }
    onItemSelect(n);
  }

  const groups = groupByDate(notifications);

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-sm font-semibold">Notifications</span>
        {unreadCount > 0 && (
          <button
            type="button"
            aria-label="Mark all as read"
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending}
            className="flex h-7 w-7 items-center justify-center rounded transition-colors hover:bg-muted"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* List */}
      <div className="max-h-[420px] overflow-y-auto">
        {isLoading && (
          <div className="space-y-px">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3 px-4 py-3">
                <div className="mt-2 h-1.5 w-1.5 rounded-full bg-muted" />
                <div className="h-8 w-8 flex-shrink-0 rounded-full bg-muted" />
                <div className="flex-1 space-y-1.5 pt-0.5">
                  <div className="h-3 w-3/4 rounded bg-muted" />
                  <div className="h-3 w-full rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && notifications.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Bell
              className="mb-2 h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm font-medium">You&apos;re all caught up</p>
            <p className="text-xs text-muted-foreground">
              No new notifications
            </p>
          </div>
        )}

        {!isLoading &&
          groups.map((group) => (
            <div key={group.label}>
              <p className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">
                {group.label}
              </p>
              {group.items.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onMarkRead={(id) => markReadMutation.mutate(id)}
                  onDelete={(id) => deleteMutation.mutate(id)}
                  isMarkingRead={
                    markReadMutation.isPending &&
                    markReadMutation.variables === n.id
                  }
                  isDeleting={
                    deleteMutation.isPending &&
                    deleteMutation.variables === n.id
                  }
                  onNavigate={onClose}
                  onCardClick={() => handleOpen(n)}
                />
              ))}
            </div>
          ))}
      </div>

      {/* Footer */}
      <div className="border-t px-4 py-2.5 text-center">
        <Link
          href="/notifications"
          onClick={onClose}
          className="text-xs text-primary hover:underline"
        >
          View all notifications →
        </Link>
      </div>
    </div>
  );
}
