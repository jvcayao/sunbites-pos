"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, ChevronRight, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SummaryCard } from "@/components/shared/summary-card";
import { TableRowSkeleton } from "@/components/shared/table-row-skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { reportQueries } from "@/lib/queries/reports";
import { useAuthStore } from "@/lib/store/auth";
import { can } from "@/lib/permissions";
import { formatPeso } from "@/lib/format";
import { CreditHistoryPanel } from "./credit-history-panel";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

// Mirrored from sunbites-api's config/sunbites.php `grade_levels` (same approach
// students-report-screen.tsx already uses locally rather than sharing a constants file).
const GRADE_LEVELS = [
  "Nursery",
  "Kinder 1",
  "Kinder 2",
  "Grade 1",
  "Grade 2",
  "Grade 3",
  "Grade 4",
  "Grade 5",
  "Grade 6",
  "Grade 7",
  "Grade 8",
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "Grade 12",
];

const SORT_OPTIONS: { value: "credit" | "name"; label: string }[] = [
  { value: "credit", label: "Highest credit owed" },
  { value: "name", label: "Name (A–Z)" },
];

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function OutstandingCreditReportScreen() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();

  const canView = can(user, "reports.export");

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const search = searchInput === "" ? "" : debouncedSearch;

  const [grade, setGrade] = useState("all");
  const [sort, setSort] = useState<"credit" | "name">("credit");
  const [page, setPage] = useState(1);
  const [expandedStudentId, setExpandedStudentId] = useState<number | null>(
    null,
  );

  function toggleExpand(id: number) {
    setExpandedStudentId((prev) => (prev === id ? null : id));
  }

  const params = {
    search: search || undefined,
    grade: grade !== "all" ? grade : undefined,
    sort: sort !== "credit" ? sort : undefined,
    page,
  };

  const { data, isLoading, isError } = useQuery({
    ...reportQueries.creditsOutstanding(params),
    enabled: canView,
  });

  // Access guard for roles other than admin/manager
  if (!canView) {
    return (
      <div className="p-6">
        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-4">
          <AlertTriangle
            className="mx-auto h-8 w-8 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-lg font-semibold text-foreground">
            Access Restricted
          </p>
          <p className="text-sm text-muted-foreground">
            {"You don't have permission to view this report."}
          </p>
          <Button variant="outline" onClick={() => router.back()}>
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  const rows = data?.data;
  const summary = data?.summary;
  const meta = data?.meta;

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div>
        <p className="text-xs text-muted-foreground">Reports</p>
        <h1 className="text-xl font-bold text-foreground">
          Outstanding Credit Report
        </h1>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-[260px]">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            className="h-9 pl-9 text-sm"
            placeholder="Search by name or student number…"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
              setExpandedStudentId(null);
            }}
            aria-label="Search by student name or number"
          />
        </div>

        <Select
          value={grade}
          onValueChange={(v) => {
            setGrade(v ?? "all");
            setPage(1);
            setExpandedStudentId(null);
          }}
        >
          <SelectTrigger
            className="h-9 w-[150px] text-sm"
            aria-label="Grade level filter"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Grades</SelectItem>
            {GRADE_LEVELS.map((g) => (
              <SelectItem key={g} value={g}>
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={sort}
          onValueChange={(v) => {
            setSort((v as "credit" | "name") ?? "credit");
            setPage(1);
          }}
        >
          <SelectTrigger
            className="h-9 w-[180px] text-sm"
            aria-label="Sort order"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
          <SummaryCard
            label="Students With Credit"
            value={String(summary.students_with_credit)}
            colorClass="border-red-200 bg-red-50"
          />
          <SummaryCard
            label="Total Outstanding"
            value={formatPeso(summary.total_outstanding_credit)}
            colorClass="border-red-200 bg-red-50"
          />
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        {isError ? (
          <p className="px-4 py-8 text-center text-sm text-destructive">
            Failed to load outstanding credit data. Please try again.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="w-8 px-4 py-2" />
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                  Student Name
                </th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                  Student Number
                </th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">
                  Grade
                </th>
                <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                  Balance
                </th>
                <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">
                  Credit
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRowSkeleton key={i} columns={6} />
                ))
              ) : !rows?.length ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-muted-foreground"
                  >
                    No students with outstanding credit found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <Fragment key={row.id}>
                    <tr
                      className="cursor-pointer hover:bg-muted/20"
                      onClick={() => toggleExpand(row.id)}
                    >
                      <td className="w-8 px-4 py-2.5 text-center text-xs text-muted-foreground">
                        {expandedStudentId === row.id ? "▼" : "▶"}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-foreground">
                        {row.student_name}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {row.student_number}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {row.grade_level}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-foreground">
                        {formatPeso(row.current_balance)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-red-600">
                        {formatPeso(row.outstanding_credit)}
                      </td>
                    </tr>
                    {expandedStudentId === row.id && (
                      <tr>
                        <td colSpan={6} className="bg-blue-50/50 px-6 py-5">
                          <CreditHistoryPanel studentId={row.id} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {meta.current_page} of {meta.last_page} ({meta.total} records)
          </span>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="flex items-center px-2 font-medium text-foreground">
              {page} / {meta.last_page}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              disabled={page === meta.last_page}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
