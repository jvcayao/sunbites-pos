import { can } from "@/lib/permissions";

export function getHomeRoute(roles: string[]): string {
  return can({ roles }, "pos.cashier-only") ? "/pos" : "/dashboard";
}
