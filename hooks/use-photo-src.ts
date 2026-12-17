import { useQuery, useQueryClient } from "@tanstack/react-query";

import { fetchAuthorizedImageUrl } from "@/lib/api/photos";

export const photoKeys = {
  src: (photoUrl: string | null | undefined) =>
    ["photo-src", photoUrl] as const,
};

/**
 * Shared by every screen that shows a student's photo (F-50/F-51). Backed by
 * useQuery instead of a local useEffect so co-mounted consumers of the same
 * photoUrl (e.g. the batch QR modal's preview + print cards) share one fetch
 * instead of each firing their own, and so a stale blob URL is revoked only
 * once its replacement is ready -- not on every consumer's unmount, since
 * other mounted consumers may still be showing it.
 */
export function usePhotoSrc(
  photoUrl: string | null | undefined,
): string | null {
  const queryClient = useQueryClient();
  const queryKey = photoKeys.src(photoUrl);

  const { data } = useQuery({
    queryKey,
    queryFn: async () => {
      const previous = queryClient.getQueryData<string>(queryKey);
      const next = await fetchAuthorizedImageUrl(photoUrl!);
      if (previous) URL.revokeObjectURL(previous);
      return next;
    },
    enabled: !!photoUrl,
    staleTime: Infinity,
  });

  return data ?? null;
}
