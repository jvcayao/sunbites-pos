"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/store/auth";
import { useAuthHydrated } from "@/lib/store/use-auth-hydrated";

export default function PosGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hydrated = useAuthHydrated();
  const token = useAuthStore((s) => s.token);
  const activeBranch = useAuthStore((s) => s.activeBranch);
  const router = useRouter();

  useEffect(() => {
    if (!hydrated) return;
    if (!token) {
      router.replace("/login");
      return;
    }
    if (!activeBranch) {
      router.replace("/branch");
      return;
    }
  }, [hydrated, token, activeBranch, router]);

  if (!hydrated || !token || !activeBranch) return null;

  return <>{children}</>;
}
