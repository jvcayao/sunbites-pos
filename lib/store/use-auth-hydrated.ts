import { useSyncExternalStore } from "react";

import { useAuthStore } from "@/lib/store/auth";

/** True once the persisted session has been read from sessionStorage; always false on the server and during hydration. */
export function useAuthHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useAuthStore.persist.onFinishHydration(onChange),
    () => useAuthStore.persist.hasHydrated(),
    () => false,
  );
}
