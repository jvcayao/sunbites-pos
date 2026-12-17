import { useMutation, useQueryClient } from "@tanstack/react-query";

import { staffNotificationApi } from "@/lib/api/staff-notifications";
import { notificationKeys } from "@/lib/queries/notifications";

import type { QueryKey } from "@tanstack/react-query";
import type {
  StaffNotification,
  StaffNotificationListResponse,
} from "@/types/staff-notification";

/** Marks a staff notification read, with an optimistic update of the list cache. */
export function useMarkNotificationRead(invalidateKeys: QueryKey[]) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => staffNotificationApi.markRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prev = queryClient.getQueryData(notificationKeys.all) as
        StaffNotificationListResponse | undefined;
      queryClient.setQueryData(
        notificationKeys.all,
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
      if (ctx?.prev) queryClient.setQueryData(notificationKeys.all, ctx.prev);
    },
    onSettled: () => {
      invalidateKeys.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
    },
  });
}
