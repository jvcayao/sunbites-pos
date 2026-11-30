"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { studentApi } from "@/lib/api/students";
import { systemConfigApi } from "@/lib/api/system-configurations";
import { useAuthStore } from "@/lib/store/auth";

import { ConfigRow } from "./config-row";
import { DailyLimitsCard } from "./daily-limits-card";
import { EditDaysDialog, YEAR_MIN, YEAR_MAX } from "./edit-days-dialog";

import type { BranchMonthlyAmountConfig } from "@/types/student";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Fallback used only while the system configuration is loading. */
const DAILY_MEAL_RATE_FALLBACK = 135;

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function TableSkeleton() {
  return (
    <div className="space-y-2 mt-4">
      {[1, 2, 3].map((k) => (
        <Skeleton key={k} className="h-12 w-full rounded-lg" />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function SubscriptionConfigScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles.includes("admin") === true;

  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<number>(currentYear);
  const [editingRow, setEditingRow] =
    useState<BranchMonthlyAmountConfig | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      router.replace("/dashboard");
    }
  }, [isAdmin, router]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["branch-monthly-amounts", year],
    queryFn: () => studentApi.getBranchMonthlyAmounts(year),
    enabled: isAdmin,
  });

  const { data: systemConfigs } = useQuery({
    queryKey: ["system-configurations"],
    queryFn: systemConfigApi.list,
    enabled: isAdmin,
  });

  const dailyMealRate =
    Number(systemConfigs?.find((c) => c.key === "daily_meal_rate")?.value) ||
    DAILY_MEAL_RATE_FALLBACK;

  if (!isAdmin) return null;

  return (
    <div className="p-6 space-y-6">
      <p className="mt-1 text-sm text-muted-foreground">
        Daily meal rate: ₱{dailyMealRate}. Amount = days × rate.
      </p>

      <DailyLimitsCard />

      {/* Year selector */}
      <div className="flex items-center gap-3">
        <Label htmlFor="config-year" className="shrink-0">
          School Year
        </Label>
        <Input
          id="config-year"
          type="number"
          min={YEAR_MIN}
          max={YEAR_MAX}
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="w-28"
        />
      </div>

      {isError ? (
        <p className="text-sm text-destructive">
          Failed to load configuration. Please try again.
        </p>
      ) : isLoading ? (
        <TableSkeleton />
      ) : !data?.length ? (
        <p className="text-sm text-muted-foreground">
          No configuration data found for {year}.
        </p>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                  Month
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                  Days
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                  Amount
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">
                  Status
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-muted-foreground">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <ConfigRow
                  key={`${row.school_month}-${year}`}
                  row={row}
                  year={year}
                  onEdit={setEditingRow}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EditDaysDialog
        row={editingRow}
        year={year}
        dailyMealRate={dailyMealRate}
        onClose={() => setEditingRow(null)}
      />
    </div>
  );
}
