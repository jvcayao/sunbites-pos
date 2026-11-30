"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Users,
  UserCheck,
  UtensilsCrossed,
  DollarSign,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { reportApi } from "@/lib/api/reports";
import { cn } from "@/lib/utils";

import { CreditAlertsWidget } from "./credit-alerts-widget";
import { LowStockWidget } from "./low-stock-widget";
import { StaffRosterWidget } from "./staff-roster-widget";
import { StatCard } from "./stat-card";
import { TopItemsWidget } from "./top-items-widget";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-PH", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Payment badge
// ---------------------------------------------------------------------------

function PaymentBadge({ method }: { method: string | null }) {
  if (!method) return <span className="text-muted-foreground text-xs">—</span>;
  const map: Record<string, string> = {
    cash: "bg-green-100 text-green-700 border-green-300",
    gcash: "bg-blue-100 text-blue-700 border-blue-300",
    wallet: "bg-purple-100 text-purple-700 border-purple-300",
    subscription: "bg-orange-100 text-orange-700 border-orange-300",
  };
  const cls =
    map[method.toLowerCase()] ?? "bg-muted text-muted-foreground border-border";
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border capitalize",
        cls,
      )}
    >
      {method}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Staff status badge
// ---------------------------------------------------------------------------

const STATUS_CLASSES: Record<string, string> = {
  Working: "bg-green-100 text-green-700 border-green-300",
  Off: "bg-muted text-muted-foreground border-border",
  OnLeave: "bg-blue-100 text-blue-700 border-blue-300",
  Emergency: "bg-red-100 text-red-700 border-red-300",
  OnBreak: "bg-yellow-100 text-amber-700 border-yellow-300",
};

export function StatusBadge({ status }: { status: string }) {
  const cls =
    STATUS_CLASSES[status] ?? "bg-muted text-muted-foreground border-border";
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border",
        cls,
      )}
    >
      {status}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function DashboardScreen() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard"],
    queryFn: reportApi.dashboard,
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-36" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="p-6">
        <p className="text-sm text-destructive">
          Failed to load dashboard. Please refresh.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          label="Total Students"
          value={data.total_students}
          icon={Users}
          colorClass="border-blue-200 bg-blue-50"
        />
        <StatCard
          label="Enrolled"
          value={data.enrolled_count}
          icon={UserCheck}
          colorClass="border-green-200 bg-green-50"
        />
        <StatCard
          label="Meals Today"
          value={data.meals_today}
          icon={UtensilsCrossed}
          colorClass="border-orange-200 bg-orange-50"
        />
        <StatCard
          label="Revenue Today"
          value={formatPeso(data.revenue_today)}
          icon={DollarSign}
          colorClass="border-purple-200 bg-purple-50"
        />
        <StatCard
          label="Walk-in Orders"
          value={data.walk_in_orders}
          icon={ShoppingBag}
          colorClass="border-amber-200 bg-amber-50"
        />
        <StatCard
          label="Wallet Orders"
          value={data.wallet_payment_orders}
          icon={Wallet}
          colorClass="border-teal-200 bg-teal-50"
        />
      </div>

      {/* Recent Orders */}
      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-semibold text-foreground">{"Today's Orders"}</h2>
          <p className="text-xs text-muted-foreground">10 most recent</p>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Receipt #
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Time
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Customer
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Items
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Payment
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.recent_orders.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  No orders today yet.
                </td>
              </tr>
            ) : (
              data.recent_orders.map((order) => (
                <tr key={order.id} className="hover:bg-muted/20">
                  <td className="px-4 py-2.5 font-mono text-xs text-foreground">
                    {order.receipt_number}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {formatTime(order.created_at)}
                  </td>
                  <td className="px-4 py-2.5">
                    {order.student ?? (
                      <span className="text-muted-foreground italic">
                        Walk-In
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 max-w-[200px] truncate text-muted-foreground">
                    {order.items
                      .map((i) => `${i.name} ×${i.quantity}`)
                      .join(", ")}
                  </td>
                  <td className="px-4 py-2.5">
                    <PaymentBadge method={order.payment_method} />
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold">
                    {formatPeso(order.total)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom widgets */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <StaffRosterWidget roster={data.staff_roster} />
        <TopItemsWidget items={data.top_items} />
        <div className="space-y-4">
          <LowStockWidget items={data.low_stock} />
          <CreditAlertsWidget alerts={data.credit_alerts} />
        </div>
      </div>
    </div>
  );
}
