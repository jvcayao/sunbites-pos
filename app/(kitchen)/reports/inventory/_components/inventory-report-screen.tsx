"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { reportApi, exportReport } from "@/lib/api/reports";
import { inventoryApi } from "@/lib/api/inventory";
import { useAuthStore } from "@/lib/store/auth";
import { cn } from "@/lib/utils";

import { CurrentStockSection } from "./current-stock-section";
import { DiscrepancySummarySection } from "./discrepancy-summary-section";
import { LogHistorySection } from "./log-history-section";

import type { InventoryReportStatus } from "@/lib/api/reports";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Status Badge
// ---------------------------------------------------------------------------

const STATUS_BADGE_MAP: Record<InventoryReportStatus, string> = {
  OUT: "bg-red-100 text-red-700 border-red-300",
  LOW: "bg-yellow-100 text-amber-700 border-yellow-300",
  OK: "bg-green-100 text-green-700 border-green-300",
  OVER: "bg-orange-100 text-orange-700 border-orange-300",
};

const STATUS_LABEL_MAP: Record<InventoryReportStatus, string> = {
  OK: "OK ✓",
  LOW: "LOW ⚠",
  OUT: "OUT ✕",
  OVER: "OVER ▲",
};

export function StatusBadge({ status }: { status: InventoryReportStatus }) {
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border uppercase",
        STATUS_BADGE_MAP[status],
      )}
    >
      {STATUS_LABEL_MAP[status]}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Log Type Badge
// ---------------------------------------------------------------------------

const LOG_TYPE_STYLES: Record<string, string> = {
  restock: "bg-green-100 text-green-700 border-green-300",
  sale: "bg-red-100 text-red-700 border-red-300",
  waste: "bg-red-100 text-red-700 border-red-300",
  manual: "bg-muted text-muted-foreground border-border",
};

export function LogTypeBadge({
  type,
  label,
}: {
  type: string;
  label?: string;
}) {
  return (
    <span
      className={cn(
        "text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize",
        LOG_TYPE_STYLES[type] ?? "bg-muted text-muted-foreground border-border",
      )}
    >
      {label ?? type}
    </span>
  );
}

export function historyRowClass(type: string): string {
  if (type === "restock") return "bg-green-50";
  if (type === "sale" || type === "waste") return "bg-red-50";
  return "bg-muted/30";
}

// ---------------------------------------------------------------------------
// Summary Card
// ---------------------------------------------------------------------------

export function SummaryCard({
  label,
  value,
  colorClass,
}: {
  label: string;
  value: number;
  colorClass?: string;
}) {
  return (
    <div className={cn("rounded-xl border bg-card p-4", colorClass)}>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-3xl font-extrabold text-foreground">{value}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Date preset tabs
// ---------------------------------------------------------------------------

export type DatePreset = "today" | "week" | "month" | "custom";

function getPresetDates(preset: DatePreset): { from: string; to: string } {
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (preset === "today") {
    const t = fmt(today);
    return { from: t, to: t };
  }
  if (preset === "week") {
    const monday = new Date(today);
    monday.setDate(today.getDate() - today.getDay() + 1);
    return { from: fmt(monday), to: fmt(today) };
  }
  if (preset === "month") {
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: fmt(first), to: fmt(today) };
  }
  return { from: "", to: "" };
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function InventoryReportScreen() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles.includes("admin") ?? false;
  const isManager = user?.roles.includes("manager") ?? false;

  // Snapshot filters
  const [statusFilter, setStatusFilter] = useState("");

  // History filters
  const [preset, setPreset] = useState<DatePreset>("today");
  const [histFilters, setHistFilters] = useState<InventoryHistoryState>(() => {
    const dates = getPresetDates("today");
    return { from: dates.from, to: dates.to, type: "", item_id: undefined };
  });
  const [appliedHistFilters, setAppliedHistFilters] =
    useState<InventoryHistoryState>(() => {
      const dates = getPresetDates("today");
      return { from: dates.from, to: dates.to, type: "", item_id: undefined };
    });
  const [histPage, setHistPage] = useState(1);

  // Snapshot query
  const { data, isLoading, isError } = useQuery({
    queryKey: ["reports-inventory"],
    queryFn: () => reportApi.inventory(),
  });

  // Inventory items for filter dropdown
  const { data: inventoryItems } = useQuery({
    queryKey: ["references-inventory"],
    queryFn: inventoryApi.list,
  });

  // History query
  const {
    data: histData,
    isLoading: histLoading,
    isError: histError,
  } = useQuery({
    queryKey: ["reports-inventory-history", appliedHistFilters, histPage],
    queryFn: () =>
      reportApi.inventory({
        from: appliedHistFilters.from || undefined,
        to: appliedHistFilters.to || undefined,
        type: appliedHistFilters.type || undefined,
        item_id: appliedHistFilters.item_id,
        page: histPage,
        include_logs: true,
        include_discrepancy: true,
      }),
  });

  const rows = data?.items ?? [];
  const summary = data?.summary;
  const histLogs = histData?.logs?.data ?? [];
  const histMeta = histData?.logs?.meta;
  const discrepancy = histData?.discrepancy ?? [];

  // Snapshot filter
  const filteredRows = statusFilter
    ? rows.filter((r) => r.status === statusFilter)
    : rows;

  function handlePresetChange(p: DatePreset) {
    setPreset(p);
    if (p !== "custom") {
      const dates = getPresetDates(p);
      setHistFilters((prev) => ({ ...prev, from: dates.from, to: dates.to }));
    }
  }

  function applyHistFilters() {
    setHistPage(1);
    setAppliedHistFilters({ ...histFilters });
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Reports</p>
          <h1 className="text-xl font-bold text-foreground">
            Inventory Report
          </h1>
        </div>
        {(isAdmin || isManager) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void exportReport("reports/inventory");
            }}
          >
            <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Export to Excel
          </Button>
        )}
      </div>

      <CurrentStockSection
        summary={summary}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        isLoading={isLoading}
        isError={isError}
        filteredRows={filteredRows}
      />

      <LogHistorySection
        preset={preset}
        onPresetChange={handlePresetChange}
        histFilters={histFilters}
        setHistFilters={setHistFilters}
        inventoryItems={inventoryItems}
        onApply={applyHistFilters}
        histLoading={histLoading}
        histError={histError}
        histLogs={histLogs}
        histMeta={histMeta}
        histPage={histPage}
        setHistPage={setHistPage}
      />

      <DiscrepancySummarySection
        isLoading={histLoading}
        discrepancy={discrepancy}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Internal type
// ---------------------------------------------------------------------------

export interface InventoryHistoryState {
  from: string;
  to: string;
  type: string;
  item_id?: number;
}
