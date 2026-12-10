"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Printer, X } from "lucide-react";

import { Button } from "@/components/ui/button";

import { studentKeys, studentQueries } from "@/lib/queries/students";
import { useAuthStore } from "@/lib/store/auth";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";

import type { EnrollmentStatus, SchoolMonth, Student } from "@/types/student";

import { BatchQrModal } from "./batch-qr-modal";
import { DeletedStudentCard } from "./deleted-student-card";
import { RemoveStudentDialog } from "./remove-student-dialog";
import { StudentFilters } from "./student-filters";
import { StudentSection } from "./student-section";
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

export type ActiveTab = "all" | "subscription" | "non_subscription";

export function StudentsScreen() {
  const user = useAuthStore((s) => s.user);

  const canTogglePayment = can(user, "students.toggle-payment");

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

  function handleStatusClick(st: Student) {
    setStatusPickerState({ studentId: st.id, current: st.enrollment_status });
  }

  const subQuery = useQuery({
    ...studentQueries.listSubscription({
      subPage,
      search,
      gradeFilter,
      statusFilter,
      monthFilter,
      yearFilter,
      paymentStatusFilter,
    }),
    enabled: !showDeleted,
  });

  const nonSubQuery = useQuery({
    ...studentQueries.listNonSubscription({
      nonSubPage,
      search,
      gradeFilter,
      statusFilter,
    }),
    enabled: !showDeleted,
  });

  const deletedQuery = useQuery({
    ...studentQueries.listDeleted({ search, gradeFilter }),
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
      <StudentFilters
        search={search}
        setSearch={setSearch}
        gradeFilter={gradeFilter}
        setGradeFilter={setGradeFilter}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        monthFilter={monthFilter}
        setMonthFilter={setMonthFilter}
        yearFilter={yearFilter}
        setYearFilter={setYearFilter}
        paymentStatusFilter={paymentStatusFilter}
        setPaymentStatusFilter={setPaymentStatusFilter}
        showDeleted={showDeleted}
        setShowDeleted={setShowDeleted}
        activeTab={activeTab}
        schoolMonths={SCHOOL_MONTHS}
      />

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
            <StudentSection
              students={subStudents}
              meta={subMeta}
              loading={subQuery.isLoading}
              accentColor="#F59E0B"
              onPageChange={setSubPage}
              skeletonRows={2}
              emptyMessage="No subscription students found."
              selectedStudents={selectedStudents}
              onSelect={toggleSelect}
              onTopUp={setTopUpStudent}
              onStatusClick={handleStatusClick}
              onRemove={setRemoveStudent}
              canTogglePayment={canTogglePayment}
            />
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-violet-600">
              Non-Subscription Students ({nonSubMeta?.total ?? 0})
            </h2>
            <StudentSection
              students={nonSubStudents}
              meta={nonSubMeta}
              loading={nonSubQuery.isLoading}
              accentColor="#8B5CF6"
              onPageChange={setNonSubPage}
              skeletonRows={2}
              emptyMessage="No non-subscription students found."
              selectedStudents={selectedStudents}
              onSelect={toggleSelect}
              onTopUp={setTopUpStudent}
              onStatusClick={handleStatusClick}
              onRemove={setRemoveStudent}
              canTogglePayment={canTogglePayment}
            />
          </div>
        </div>
      ) : activeTab === "subscription" ? (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <StudentSection
            students={subStudents}
            meta={subMeta}
            loading={subQuery.isLoading}
            accentColor="#F59E0B"
            onPageChange={setSubPage}
            selectedStudents={selectedStudents}
            onSelect={toggleSelect}
            onTopUp={setTopUpStudent}
            onStatusClick={handleStatusClick}
            onRemove={setRemoveStudent}
            canTogglePayment={canTogglePayment}
          />
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <StudentSection
            students={nonSubStudents}
            meta={nonSubMeta}
            loading={nonSubQuery.isLoading}
            accentColor="#8B5CF6"
            onPageChange={setNonSubPage}
            selectedStudents={selectedStudents}
            onSelect={toggleSelect}
            onTopUp={setTopUpStudent}
            onStatusClick={handleStatusClick}
            onRemove={setRemoveStudent}
            canTogglePayment={canTogglePayment}
          />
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
          invalidateKeys={[
            studentKeys.listAll,
            studentKeys.detail(topUpStudent.id),
          ]}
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
            studentKeys.listAll,
            studentKeys.detail(statusPickerState.studentId),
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
