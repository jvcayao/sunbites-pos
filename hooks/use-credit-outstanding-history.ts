import { useInfiniteQuery } from "@tanstack/react-query";

import { reportApi } from "@/lib/api/reports";
import { reportKeys } from "@/lib/queries/reports";

export function useOutstandingCreditHistory(
  studentId: number,
  type: "charged" | "paid",
) {
  return useInfiniteQuery({
    queryKey: reportKeys.creditsOutstandingHistory(studentId, type),
    queryFn: ({ pageParam }) =>
      reportApi.creditsOutstandingHistory(studentId, {
        type,
        page: pageParam,
        per_page: 15,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
    enabled: !!studentId,
  });
}
