import { useAuthStore } from "@/lib/store/auth";

/** Fetches an auth-protected image and returns an object URL. The caller must URL.revokeObjectURL it on cleanup. */
export async function fetchAuthorizedImageUrl(url: string): Promise<string> {
  const { token, activeBranch } = useAuthStore.getState();
  const headers: Record<string, string> = { Accept: "image/*" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (activeBranch) headers["X-Branch-Id"] = String(activeBranch.id);

  const response = await fetch(url, { headers });
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
