import { queryOptions } from "@tanstack/react-query";

import { announcementApi } from "@/lib/api/announcements";

export const announcementKeys = {
  all: ["announcements"] as const,
  detail: (id: string) => ["announcement", id] as const,
};

export const announcementQueries = {
  list: () =>
    queryOptions({
      queryKey: announcementKeys.all,
      queryFn: () => announcementApi.list({ per_page: 50 }),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: announcementKeys.detail(id),
      queryFn: () => announcementApi.show(Number(id)),
    }),
};
