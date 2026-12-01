import { queryOptions } from "@tanstack/react-query";

import { staffNotificationApi } from "@/lib/api/staff-notifications";

export const notificationKeys = {
  all: ["staff-notifications"] as const,
  unreadCount: ["staff-unread-count"] as const,
};

export const notificationQueries = {
  list: (perPage: number) =>
    queryOptions({
      queryKey: notificationKeys.all,
      queryFn: () => staffNotificationApi.list({ per_page: perPage }),
    }),
  unreadCount: () =>
    queryOptions({
      queryKey: notificationKeys.unreadCount,
      queryFn: () => staffNotificationApi.unreadCount(),
    }),
};
