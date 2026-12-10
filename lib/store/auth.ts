import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { AuthUser, Branch } from "@/types/auth";

export interface AuthState {
  /**
   * The Sanctum bearer token. Persisted to sessionStorage together with the user profile and
   * active branch (see `partialize`), so staff stay signed in across a refresh in the same tab.
   * sessionStorage is per tab and is cleared when the tab closes. Accepted trade-off: steering D1.
   */
  token: string | null;
  user: AuthUser | null;
  activeBranch: Branch | null;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  setActiveBranch: (branch: Branch | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      activeBranch: null,
      login: (token, user) => set({ token, user, activeBranch: null }),
      logout: () => set({ token: null, user: null, activeBranch: null }),
      setActiveBranch: (branch) => set({ activeBranch: branch }),
    }),
    {
      name: "sunbites-pos-auth",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        activeBranch: state.activeBranch,
      }),
    },
  ),
);
