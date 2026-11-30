"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { EchoProvider } from "@/components/providers/echo-provider";
import { KitchenLayout } from "@/components/layouts/kitchen-layout";
import { useAuthStore } from "@/lib/store/auth";
import { useAuthHydrated } from "@/lib/store/use-auth-hydrated";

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
    if (user?.roles.includes("cashier")) {
      router.replace("/pos");
    }
  }, [hydrated, token, activeBranch, user, router]);

  const isCashier = user?.roles.includes("cashier");
  if (!hydrated || !token || !activeBranch || isCashier) return null;

  return (
    <EchoProvider>
      <KitchenLayout>{children}</KitchenLayout>
    </EchoProvider>
  );
}
