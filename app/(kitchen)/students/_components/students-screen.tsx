"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Printer, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { studentApi } from "@/lib/api/students";
import { useAuthStore } from "@/lib/store/auth";
import { cn } from "@/lib/utils";

import type { EnrollmentStatus, SchoolMonth, Student } from "@/types/student";

import { BatchQrModal } from "./batch-qr-modal";
import { DeletedStudentCard } from "./deleted-student-card";
import { RemoveStudentDialog } from "./remove-student-dialog";
import { StudentRow } from "./student-row";
import { Pagination } from "./pagination";
import { WalletTopUpModal } from "@/components/students/wallet-top-up-modal";
import { StatusPickerDialog } from "@/components/students/status-picker-dialog";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SCHOOL_MONTHS: { value: SchoolMonth; label: string; short: string }[] = [
  { value: "june", label: "June", short: "Jun" },
  { value: "july", label: "July", short: "Jul" },
  { value: "august", label: "August", short: "Aug" },
  { value: "september", label: "September", short: "Sep" },
  { value: "october", label: "October", short: "Oct" },
  { value: "november", label: "November", short: "Nov" },
  { value: "december", label: "December", short: "Dec" },
  { value: "january", label: "January", short: "Jan" },
  { value: "february", label: "February", short: "Feb" },
  { value: "march", label: "March", short: "Mar" },
];

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type ActiveTab = "all" | "subscription" | "non_subscription";

export function StudentsScreen() {
  const user = useAuthStore((s) => s.user);

  const canTogglePayment =
    !!user && (user.roles.includes("admin") || user.roles.includes("manager"));

  const [showDeleted, setShowDeleted] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("all");
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<
    Map<number, Student>
  >(new Map());
  const [subPage, setSubPage] = useState(1);
  const [nonSubPage, setNonSubPage] = useState(1);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [topUpStudent, setTopUpStudent] = useState<Student | null>(null);
  const [statusPickerState, setStatusPickerState] = useState<{
    studentId: number;
    current: EnrollmentStatus;
  } | null>(null);
  const [removeStudent, setRemoveStudent] = useState<Student | null>(null);

  const handleStatusClick = useCallback((st: Student) => {
    setStatusPickerState({ studentId: st.id, current: st.enrollment_status });
  }, []);

  const subQuery = useQuery({
    queryKey: [
      "students",
      "subscription",
      {
        subPage,
        search,
        gradeFilter,
        statusFilter,
        monthFilter,
        yearFilter,
        paymentStatusFilter,
      },
    ],
    queryFn: () =>
      studentApi.list({
        type: "subscription",
        page: subPage,
        search: search || undefined,
        grade: gradeFilter || undefined,
        status: statusFilter || undefined,
        month: monthFilter ? (monthFilter as SchoolMonth) : undefined,
        year: yearFilter ? Number(yearFilter) : undefined,
        payment_status: paymentStatusFilter || undefined,
      }),
    enabled: !showDeleted,
  });

  const nonSubQuery = useQuery({
    queryKey: [
      "students",
      "non_subscription",
      {
        nonSubPage,
        search,
        gradeFilter,
        statusFilter,
      },
    ],
    queryFn: () =>
      studentApi.list({
        type: "non_subscription",
        page: nonSubPage,
        search: search || undefined,
        grade: gradeFilter || undefined,
        status: statusFilter || undefined,
      }),
    enabled: !showDeleted,
  });

  const deletedQuery = useQuery({
    queryKey: ["students", "deleted", { search, gradeFilter }],
    queryFn: () =>
      studentApi.list({
        deleted: 1,
        search: search || undefined,
        grade: gradeFilter || undefined,
      }),
    enabled: showDeleted,
  });

  const subStudents = subQuery.data?.data ?? [];
  const nonSubStudents = nonSubQuery.data?.data ?? [];
  const deletedStudents = deletedQuery.data?.data ?? [];

  const subMeta = subQuery.data?.meta;
  const nonSubMeta = nonSubQuery.data?.meta;

  const isLoading = showDeleted
    ? deletedQuery.isLoading
    : subQuery.isLoading || nonSubQuery.isLoading;

  const isError = showDeleted
    ? deletedQuery.isError
    : subQuery.isError || nonSubQuery.isError;

  function toggleSelect(student: Student, checked: boolean) {
    setSelectedStudents((prev) => {
      const next = new Map(prev);
      if (checked) {
        next.set(student.id, student);
      } else {
        next.delete(student.id);
      }
      return next;
    });
  }

  function clearSelection() {
    setSelectedStudents(new Map());
  }

  function renderStudentSection(
    students: Student[],
    meta:
      | {
          current_page: number;
          last_page: number;
          from: number | null;
          to: number | null;
          total: number;
        }
      | undefined,
    loading: boolean,
    accentColor: string,
    onPageChange: (p: number) => void,
    skeletonRows = 3,
    emptyMessage = "No students found.",
  ) {
    if (loading) {
      return (
        <div className="space-y-2">
          {Array.from({ length: skeletonRows }, (_, k) => (
            <div key={k} className="h-14 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      );
    }
    if (students.length === 0) {
      return (
        <p className="text-sm text-muted-foreground py-6 text-center">
          {emptyMessage}
        </p>
      );
    }
    return (
      <>
        <div className="space-y-2">
          {students.map((s) => (
            <StudentRow
              key={s.id}
              student={s}
              selected={selectedStudents.has(s.id)}
              onSelect={toggleSelect}
              onTopUp={setTopUpStudent}
              onStatusClick={handleStatusClick}
              onRemove={setRemoveStudent}
              canTogglePayment={canTogglePayment}
              accentColor={accentColor}
            />
          ))}
        </div>
        {meta && (
          <Pagination
            currentPage={meta.current_page}
            lastPage={meta.last_page}
            from={meta.from}
            to={meta.to}
            total={meta.total}
            onPageChange={onPageChange}
          />
        )}
      </>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <style>{`@media print { .no-print { display: none !important; } }`}</style>

      {/* Header */}
      <div className="flex items-center justify-between no-print">
        <div>
          <p className="text-xs text-muted-foreground">Students</p>
          <h1 className="text-xl font-bold text-foreground">Student Portal</h1>
        </div>
        <Link
          href="/enrollment"
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          + Enroll Student
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 sm:flex-row no-print">
        <Input
          placeholder="Search students…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-xs"
          aria-label="Search students"
        />
        <Select
          value={gradeFilter}
          onValueChange={(v) => setGradeFilter(v === "all" ? "" : (v ?? ""))}
        >
          <SelectTrigger
            className="w-full sm:w-40"
            aria-label="Filter by grade"
          >
            <SelectValue placeholder="Grade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Grades</SelectItem>
            {[
              "Nursery",
              "Kinder 1",
              "Kinder 2",
              "Grade 1",
              "Grade 2",
              "Grade 3",
              "Grade 4",
              "Grade 5",
              "Grade 6",
            ].map((g) => (
              <SelectItem key={g} value={g}>
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {!showDeleted && (
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v === "all" ? "" : (v ?? ""))}
          >
            <SelectTrigger
              className="w-full sm:w-44"
              aria-label="Filter by status"
            >
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="enrolled">Enrolled</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="unenrolled">Unenrolled</SelectItem>
              <SelectItem value="banned">Banned</SelectItem>
              <SelectItem value="graduated">Graduated</SelectItem>
            </SelectContent>
          </Select>
        )}

        {!showDeleted && activeTab === "subscription" && (
          <>
            <Select
              value={monthFilter}
              onValueChange={(v) =>
                setMonthFilter(v === "all" ? "" : (v ?? ""))
              }
            >
              <SelectTrigger
                className="w-full sm:w-40"
                aria-label="Filter by month"
              >
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Months</SelectItem>
                {SCHOOL_MONTHS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={yearFilter}
              onValueChange={(v) => setYearFilter(v === "all" ? "" : (v ?? ""))}
            >
              <SelectTrigger
                className="w-full sm:w-32"
                aria-label="Filter by year"
              >
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                {Array.from(
                  { length: 5 },
                  (_, i) => new Date().getFullYear() - 2 + i,
                ).map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={paymentStatusFilter}
              onValueChange={(v) =>
                setPaymentStatusFilter(v === "all" ? "" : (v ?? ""))
              }
            >
              <SelectTrigger
                className="w-full sm:w-40"
                aria-label="Filter by payment status"
              >
                <SelectValue placeholder="Payment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payments</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}

        <button
          type="button"
          onClick={() => setShowDeleted((prev) => !prev)}
          className={cn(
            "rounded-lg border px-4 py-2 text-sm font-medium transition-colors sm:ml-auto",
            showDeleted
              ? "border-destructive bg-destructive text-destructive-foreground"
              : "border-border hover:bg-muted/40 text-muted-foreground",
          )}
        >
          {showDeleted ? "Hide Deleted" : "Show Deleted"}
        </button>
      </div>

      {/* Type tabs — hidden in deleted mode */}
      {!showDeleted && (
        <div className="flex gap-2 no-print">
          {(
            [
              { value: "all", label: "All" },
              {
                value: "subscription",
                label: `Subscription (${subMeta?.total ?? 0})`,
              },
              {
                value: "non_subscription",
                label: `Non-Subscription (${nonSubMeta?.total ?? 0})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setActiveTab(tab.value)}
              className={cn(
                "rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
                activeTab === tab.value
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border hover:bg-muted/40 text-muted-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      {isError ? (
        <div className="rounded-xl border border-border bg-card px-6 py-10 text-center text-sm text-destructive">
          Failed to load students. Please try again.
        </div>
      ) : isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-40 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : showDeleted ? (
        !deletedStudents.length ? (
          <div className="rounded-xl border border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            No removed students found.
          </div>
        ) : (
          <div className="space-y-3">
            {deletedStudents.map((s) => (
              <DeletedStudentCard key={s.id} student={s} />
            ))}
          </div>
        )
      ) : activeTab === "all" ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-600">
              Subscription Students ({subMeta?.total ?? 0})
            </h2>
            {renderStudentSection(
              subStudents,
              subMeta,
              subQuery.isLoading,
              "#F59E0B",
              setSubPage,
              2,
              "No subscription students found.",
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-violet-600">
              Non-Subscription Students ({nonSubMeta?.total ?? 0})
            </h2>
            {renderStudentSection(
              nonSubStudents,
              nonSubMeta,
              nonSubQuery.isLoading,
              "#8B5CF6",
              setNonSubPage,
              2,
              "No non-subscription students found.",
            )}
          </div>
        </div>
      ) : activeTab === "subscription" ? (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          {renderStudentSection(
            subStudents,
            subMeta,
            subQuery.isLoading,
            "#F59E0B",
            setSubPage,
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          {renderStudentSection(
            nonSubStudents,
            nonSubMeta,
            nonSubQuery.isLoading,
            "#8B5CF6",
            setNonSubPage,
          )}
        </div>
      )}

      {/* Floating action bar */}
      {selectedStudents.size >= 1 && (
        <div className="no-print fixed bottom-6 left-1/2 -translate-x-1/2 shadow-lg border border-border rounded-2xl bg-white px-6 py-3 flex items-center gap-4 z-50">
          <span className="bg-primary text-primary-foreground rounded-full px-3 py-0.5 text-sm font-bold">
            {selectedStudents.size}
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => setShowBatchModal(true)}
          >
            <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Print QR Codes
          </Button>
          <button
            type="button"
            onClick={clearSelection}
            aria-label="Clear selection"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Modals */}
      <BatchQrModal
        open={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        students={Array.from(selectedStudents.values())}
      />

      {topUpStudent && (
        <WalletTopUpModal
          open={!!topUpStudent}
          onClose={() => setTopUpStudent(null)}
          studentId={topUpStudent.id}
          studentName={topUpStudent.full_name}
          currentBalance={topUpStudent.wallet_balance ?? 0}
          idPrefix="topup"
          resetOnSuccess
          invalidateKeys={[["students"], ["student", topUpStudent.id]]}
        />
      )}

      {statusPickerState && (
        <StatusPickerDialog
          open={!!statusPickerState}
          onClose={() => setStatusPickerState(null)}
          studentId={statusPickerState.studentId}
          currentStatus={statusPickerState.current}
          idPrefix="status"
          invalidateKeys={[
            ["students"],
            ["student", statusPickerState.studentId],
          ]}
        />
      )}

      <RemoveStudentDialog
        open={!!removeStudent}
        onClose={() => setRemoveStudent(null)}
        student={removeStudent}
      />
    </div>
  );
}
