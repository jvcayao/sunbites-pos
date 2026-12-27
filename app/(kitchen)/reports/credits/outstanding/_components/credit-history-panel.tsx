"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOutstandingCreditHistory } from "@/hooks/use-credit-outstanding-history";
import { cn } from "@/lib/utils";
import { formatPeso, formatDateOrDash } from "@/lib/format";

// ---------------------------------------------------------------------------
// Section skeleton
// ---------------------------------------------------------------------------

function SectionSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Charged section (left — "Credit History")
// ---------------------------------------------------------------------------

function ChargedSection({ studentId }: { studentId: number }) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetchingNextPage,
    isError,
  } = useOutstandingCreditHistory(studentId, "charged");

  const rows = data?.pages.flatMap((p) => p.data) ?? [];
  const total = data?.pages[0]?.meta.total ?? 0;
  const remaining = Math.max(0, total - rows.length);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-800">
          Credit History
        </span>
      </div>

      {isLoading ? (
        <SectionSkeleton />
      ) : isError ? (
        <p className="py-4 text-center text-xs text-red-500">
          Failed to load. Please try again.
        </p>
      ) : rows.length === 0 && !hasNextPage ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          No credit history found.
        </p>
      ) : (
        <>
          <table aria-label="Credit history" className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th
                  scope="col"
                  className="pb-1.5 text-left font-semibold uppercase tracking-wider"
                >
                  Date
                </th>
                <th
                  scope="col"
                  className="pb-1.5 text-left font-semibold uppercase tracking-wider"
                >
                  Description
                </th>
                <th
                  scope="col"
                  className="pb-1.5 text-right font-semibold uppercase tracking-wider"
                >
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-muted/10">
                  <td className="py-1.5 pr-3 text-muted-foreground">
                    {formatDateOrDash(row.date)}
                  </td>
                  <td className="py-1.5 pr-3">{row.description || "—"}</td>
                  <td className="py-1.5 text-right font-medium text-red-600">
                    {formatPeso(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {hasNextPage && (
            <div className="mt-3 text-center">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-blue-600 hover:text-blue-700"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage
                  ? "Loading..."
                  : `Load more (${remaining} remaining)`}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Paid section (right — "Paid History")
// ---------------------------------------------------------------------------

function PaidSection({ studentId }: { studentId: number }) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetchingNextPage,
    isError,
  } = useOutstandingCreditHistory(studentId, "paid");

  const rows = data?.pages.flatMap((p) => p.data) ?? [];
  const total = data?.pages[0]?.meta.total ?? 0;
  const remaining = Math.max(0, total - rows.length);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">
          Paid History
        </span>
      </div>

      {isLoading ? (
        <SectionSkeleton />
      ) : isError ? (
        <p className="py-4 text-center text-xs text-red-500">
          Failed to load. Please try again.
        </p>
      ) : rows.length === 0 && !hasNextPage ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          No paid history found.
        </p>
      ) : (
        <>
          <table aria-label="Paid history" className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th
                  scope="col"
                  className="pb-1.5 text-left font-semibold uppercase tracking-wider"
                >
                  Date
                </th>
                <th
                  scope="col"
                  className="pb-1.5 text-left font-semibold uppercase tracking-wider"
                >
                  Resolution
                </th>
                <th
                  scope="col"
                  className="pb-1.5 text-left font-semibold uppercase tracking-wider"
                >
                  Staff
                </th>
                <th
                  scope="col"
                  className="pb-1.5 text-right font-semibold uppercase tracking-wider"
                >
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-muted/10">
                  <td className="py-1.5 pr-3 text-muted-foreground">
                    {formatDateOrDash(row.date)}
                  </td>
                  <td className="py-1.5 pr-3">
                    {row.type === "waived"
                      ? "Waived"
                      : (row.payment_method_label ?? "—")}
                  </td>
                  <td className="py-1.5 pr-3">{row.performed_by ?? "—"}</td>
                  <td className="py-1.5 text-right font-medium text-green-700">
                    {formatPeso(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {hasNextPage && (
            <div className="mt-3 text-center">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-blue-600 hover:text-blue-700"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage
                  ? "Loading..."
                  : `Load more (${remaining} remaining)`}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

interface Props {
  studentId: number;
  className?: string;
}

export function CreditHistoryPanel({ studentId, className }: Props) {
  return (
    <div className={cn("grid grid-cols-1 gap-6 sm:grid-cols-2", className)}>
      <ChargedSection studentId={studentId} />
      <PaidSection studentId={studentId} />
    </div>
  );
}
