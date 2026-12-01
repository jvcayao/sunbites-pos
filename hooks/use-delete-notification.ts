import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { staffNotificationApi } from "@/lib/api/staff-notifications";
import { notificationKeys } from "@/lib/queries/notifications";

import type { QueryKey } from "@tanstack/react-query";
import type {
  StaffNotification,
  StaffNotificationListResponse,
} from "@/types/staff-notification";

interface UseDeleteNotificationOptions {
  invalidateKeys: QueryKey[];
  /** notifications-screen.tsx only -- see F-44: bell/panel fail silently. */
  showErrorToast?: boolean;
  onSettled?: () => void;
}

/** Deletes a staff notification, with an optimistic update of the list cache. */
export function useDeleteNotification({
  invalidateKeys,
  showErrorToast,
  onSettled,
}: UseDeleteNotificationOptions) {
  const queryClient = useQueryClient();

  return useMutation({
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
      if (showErrorToast) {
        toast.error("Failed to delete notification.");
      }
    },
    onSettled: () => {
      invalidateKeys.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
      onSettled?.();
    },
  });
}
