"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { exportReport } from "@/lib/api/reports";
import { inventoryQueries } from "@/lib/queries/inventory";
import { reportQueries } from "@/lib/queries/reports";
import { useAuthStore } from "@/lib/store/auth";
import { can } from "@/lib/permissions";

import { CurrentStockSection } from "./current-stock-section";
import { getPresetDates } from "./date-preset";
import { DiscrepancySummarySection } from "./discrepancy-summary-section";
import { LogHistorySection } from "./log-history-section";

import type { InventoryHistoryState } from "@/lib/api/reports";
import type { DatePreset } from "./date-preset";

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

/**
 * The "All Status" dropdown's values are the uppercase `InventoryStatus` the
 * row data already uses ("OK"/"LOW"/"OUT"/"OVER"). The backend's `status`
 * query param (`ShowInventoryReportRequest`) only accepts the lowercase
 * `out`/`low`/`over` — it has no "OK only" filter at all. "OK" is mapped to
 * "no filter" here rather than sent to the backend (which would 422 it)
 * — a flagged spec/backend gap, not a silent match with the old
 * client-side filter's "OK only" behavior.
 */
function toBackendStatus(filter: string): string | undefined {
  switch (filter) {
    case "LOW":
      return "low";
    case "OUT":
      return "out";
    case "OVER":
      return "over";
    default:
      return undefined;
  }
}

export function InventoryReportScreen() {
  const user = useAuthStore((s) => s.user);
  const canExport = can(user, "reports.export");

  // Snapshot filters
  const [statusFilter, setStatusFilter] = useState("");
  const [snapshotPage, setSnapshotPage] = useState(1);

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
  const [discrepancyPage, setDiscrepancyPage] = useState(1);

  // Snapshot query
  const { data, isLoading, isError } = useQuery(
    reportQueries.inventorySnapshot(
      toBackendStatus(statusFilter) ?? "",
      snapshotPage,
    ),
  );

  // Inventory items for filter dropdown — the complete, unpaginated list.
  const { data: inventoryOptions } = useQuery(inventoryQueries.options());

  // History query
  const {
    data: histData,
    isLoading: histLoading,
    isError: histError,
  } = useQuery(
    reportQueries.inventoryHistory(
      appliedHistFilters,
      histPage,
      discrepancyPage,
    ),
  );

  const rows = data?.items?.data ?? [];
  const rowsMeta = data?.items?.meta;
  const summary = data?.summary;
  const histLogs = histData?.logs?.data ?? [];
  const histMeta = histData?.logs?.meta;
  const discrepancy = histData?.discrepancy?.data ?? [];
  const discrepancyMeta = histData?.discrepancy?.meta;

  function handleStatusFilterChange(value: string) {
    setStatusFilter(value);
    setSnapshotPage(1);
  }

  function handlePresetChange(p: DatePreset) {
    setPreset(p);
    if (p !== "custom") {
      const dates = getPresetDates(p);
      setHistFilters((prev) => ({ ...prev, from: dates.from, to: dates.to }));
    }
  }

  function applyHistFilters() {
    setHistPage(1);
    setDiscrepancyPage(1);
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
        {canExport && (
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
        onStatusFilterChange={handleStatusFilterChange}
        isLoading={isLoading}
        isError={isError}
        rows={rows}
        meta={rowsMeta}
        page={snapshotPage}
        setPage={setSnapshotPage}
      />

      <LogHistorySection
        preset={preset}
        onPresetChange={handlePresetChange}
        histFilters={histFilters}
        setHistFilters={setHistFilters}
        inventoryItems={inventoryOptions?.data}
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
        meta={discrepancyMeta}
        page={discrepancyPage}
        setPage={setDiscrepancyPage}
      />
    </div>
  );
}
