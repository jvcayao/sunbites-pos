import { TableRowSkeleton } from "@/components/shared/table-row-skeleton";

import { StudentReportRowItem } from "./student-report-row";

import type { StudentReportRow } from "@/lib/api/reports";

interface StudentReportTableProps {
  isError: boolean;
  isLoading: boolean;
  rows: StudentReportRow[] | undefined;
  expandedRowId: number | null;
  onToggleRow: (id: number) => void;
}

export function StudentReportTable({
  isError,
  isLoading,
  rows,
  expandedRowId,
  onToggleRow,
}: StudentReportTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      {isError ? (
        <p className="px-4 py-8 text-center text-sm text-destructive">
          Failed to load student data. Please try again.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Name
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Student #
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Grade
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Section
              </th>
              <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                Status
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                Wallet Balance
              </th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                Total Spent
              </th>
              <th className="w-8 px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRowSkeleton key={i} columns={8} />
              ))
            ) : !rows?.length ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  No students found for the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <StudentReportRowItem
                  key={row.id}
                  row={row}
                  isExpanded={expandedRowId === row.id}
                  onToggle={() => onToggleRow(row.id)}
                />
              ))
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
