import Link from "next/link";

import { formatPeso } from "@/lib/format";

import type { DashboardData } from "@/lib/api/reports";

// ---------------------------------------------------------------------------
// Credit Alerts Widget
// ---------------------------------------------------------------------------

export function CreditAlertsWidget({
  alerts,
  totalCount,
}: {
  alerts: DashboardData["credit_alerts"];
  totalCount: number;
}) {
  if (alerts.length === 0) return null;

  return (
    <div className="rounded-xl border border-red-300 bg-red-50">
      <div className="border-b border-red-200 px-4 py-3">
        <h2 className="font-semibold text-red-800">
          Outstanding Credit Alerts
        </h2>
        <p className="text-xs text-red-600">Students with unpaid credit</p>
      </div>
      <div className="max-h-80 divide-y divide-red-200 overflow-y-auto">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className="flex items-center justify-between px-4 py-2.5"
          >
            <div>
              <p className="text-sm font-medium text-red-900">
                {alert.full_name}
              </p>
              <p className="text-xs text-red-700">{alert.grade_level}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-red-700">
                {formatPeso(alert.credit_balance)}
              </span>
              <Link
                href={`/students/${alert.id}`}
                className="text-xs font-medium text-red-600 hover:underline"
                aria-label={`View ${alert.full_name}'s profile`}
              >
                View
              </Link>
            </div>
          </div>
        ))}
      </div>
      {totalCount > alerts.length && (
        <div className="border-t border-red-200 px-4 py-2">
          <Link
            href="/reports/credits/outstanding"
            className="text-xs font-medium text-red-600 hover:underline"
          >
            View all ({totalCount})
          </Link>
        </div>
      )}
    </div>
  );
}
