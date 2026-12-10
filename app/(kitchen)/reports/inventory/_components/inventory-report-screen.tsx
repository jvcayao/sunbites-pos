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

export function InventoryReportScreen() {
  const user = useAuthStore((s) => s.user);
  const canExport = can(user, "reports.export");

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
  const { data, isLoading, isError } = useQuery(
    reportQueries.inventorySnapshot(),
  );

  // Inventory items for filter dropdown
  const { data: inventoryItems } = useQuery(inventoryQueries.list());

  // History query
  const {
    data: histData,
    isLoading: histLoading,
    isError: histError,
  } = useQuery(reportQueries.inventoryHistory(appliedHistFilters, histPage));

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
