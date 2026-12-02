"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { EchoProvider } from "@/components/providers/echo-provider";
import { KitchenLayout } from "@/components/layouts/kitchen-layout";
import { useAuthStore } from "@/lib/store/auth";
import { useAuthHydrated } from "@/lib/store/use-auth-hydrated";
import { can } from "@/lib/permissions";

export default function KitchenGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hydrated = useAuthHydrated();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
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
    if (can(user, "pos.cashier-only")) {
      router.replace("/pos");
    }
  }, [hydrated, token, activeBranch, user, router]);

  const isCashier = can(user, "pos.cashier-only");
  if (!hydrated || !token || !activeBranch || isCashier) return null;

  return (
    <EchoProvider>
      <KitchenLayout>{children}</KitchenLayout>
    </EchoProvider>
  );
}
