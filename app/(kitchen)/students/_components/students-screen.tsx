"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Printer, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

import type { ApiError } from "@/types/auth";
import type {
  EnrollmentStatus,
  SchoolMonth,
  Student,
  WalletPaymentMethod,
} from "@/types/student";

import { BatchQrModal } from "./batch-qr-modal";
import { DeletedStudentCard } from "./deleted-student-card";
import { RemoveStudentDialog } from "./remove-student-dialog";
import { StudentRow } from "./student-row";
import { Pagination } from "./pagination";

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

const ENROLLMENT_STATUS_CONFIG: Record<
  EnrollmentStatus,
  { label: string; className: string }
> = {
  enrolled: {
    label: "Enrolled",
    className:
      "bg-green-100 text-green-700 border-green-300 text-[11px] font-bold px-3 py-1 rounded-full border cursor-pointer",
  },
  paused: {
    label: "Paused",
    className:
      "bg-yellow-100 text-amber-700 border-yellow-300 text-[11px] font-bold px-3 py-1 rounded-full border cursor-pointer",
  },
  unenrolled: {
    label: "Unenrolled",
    className:
      "bg-muted text-muted-foreground border-border text-[11px] font-bold px-3 py-1 rounded-full border cursor-pointer",
  },
  banned: {
    label: "Banned",
    className:
      "bg-red-100 text-destructive border-red-300 text-[11px] font-bold px-3 py-1 rounded-full border cursor-pointer",
  },
  graduated: {
    label: "Graduated",
    className:
      "bg-purple-100 text-purple-700 border-purple-300 text-[11px] font-bold px-3 py-1 rounded-full border cursor-pointer",
  },
};

const STATUS_EMOJI: Record<EnrollmentStatus, string> = {
  enrolled: "Enrolled",
  paused: "Paused",
  unenrolled: "Unenrolled",
  banned: "Banned",
  graduated: "Graduated",
};

// ---------------------------------------------------------------------------
// Wallet top-up schema
// ---------------------------------------------------------------------------

const topUpSchema = z.object({
  amount: z
    .number({ error: "Amount is required" })
    .min(1, "Amount must be at least ₱1")
    .max(100_000, "Amount cannot exceed ₱100,000"),
  payment_method: z.enum(["cash", "gcash", "bank_transfer"]),
  reference_number: z.string().optional(),
  note: z.string().max(255, "Note must be 255 characters or fewer").optional(),
});

// ---------------------------------------------------------------------------
// WalletTopUpModal
// ---------------------------------------------------------------------------

interface WalletTopUpModalProps {
  open: boolean;
  onClose: () => void;
  student: Student;
}

function WalletTopUpModal({ open, onClose, student }: WalletTopUpModalProps) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<WalletPaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [successMsg, setSuccessMsg] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      studentApi.topUp(student.id, {
        amount: Number(amount),
        payment_method: paymentMethod,
        reference_number: referenceNumber || undefined,
        note: note || undefined,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["student", student.id] });
      setSuccessMsg(
        `Wallet topped up. New balance: ₱${Number(data.new_balance).toFixed(2)}`,
      );
      setAmount("");
      setReferenceNumber("");
      setNote("");
    },
    onError: (err: ApiError) => {
      if (err.errors) setErrors(err.errors);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = topUpSchema.safeParse({
      amount: Number(amount),
      payment_method: paymentMethod,
      reference_number: referenceNumber || undefined,
      note: note || undefined,
    });
    if (!result.success) {
      setErrors(result.error.flatten().fieldErrors as Record<string, string[]>);
      return;
    }
    setErrors({});
    setSuccessMsg("");
    mutation.mutate();
  }

  const currentBalance = student.wallet_balance ?? 0;
  const newBalance = currentBalance + (Number(amount) || 0);

  function handleClose() {
    setAmount("");
    setPaymentMethod("cash");
    setReferenceNumber("");
    setNote("");
    setErrors({});
    setSuccessMsg("");
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Top Up Wallet</DialogTitle>
          <DialogDescription>
            Add funds to {student.full_name}&apos;s wallet.
          </DialogDescription>
        </DialogHeader>

        {successMsg ? (
          <div className="rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-800">
            {successMsg}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="topup-amount">Amount (₱)</Label>
              <Input
                id="topup-amount"
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={!!errors.amount?.length}
                className={cn(errors.amount?.length && "border-destructive")}
              />
              {errors.amount?.[0] && (
                <p className="text-xs text-destructive">{errors.amount[0]}</p>
              )}
            </div>

            {Number(amount) > 0 && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                New Balance After Top-Up:{" "}
                <span className="font-bold">₱{newBalance.toFixed(2)}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <div className="flex gap-2 flex-wrap">
                {(
                  [
                    { value: "cash", label: "Cash" },
                    { value: "gcash", label: "GCash" },
                    { value: "bank_transfer", label: "Bank Transfer" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPaymentMethod(m.value)}
                    className={cn(
                      "rounded-lg border px-4 py-2 text-sm transition-colors",
                      paymentMethod === m.value
                        ? "border-primary bg-primary/5 text-primary font-semibold"
                        : "border-border hover:bg-muted/40",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {(paymentMethod === "gcash" ||
              paymentMethod === "bank_transfer") && (
              <div className="space-y-1.5">
                <Label htmlFor="topup-ref">Reference Number</Label>
                <Input
                  id="topup-ref"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Transaction reference…"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="topup-note">Note (optional)</Label>
              <Input
                id="topup-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Weekly allowance"
              />
            </div>

            {mutation.isError && !Object.keys(errors).length && (
              <p className="text-sm text-destructive">
                {(mutation.error as ApiError)?.message ?? "An error occurred."}
              </p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Processing…" : "Top Up Wallet"}
              </Button>
            </DialogFooter>
          </form>
        )}

        {successMsg && (
          <DialogFooter>
            <Button onClick={handleClose}>Close</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// StatusPickerDialog
// ---------------------------------------------------------------------------

interface StatusPickerDialogProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  currentStatus: EnrollmentStatus;
}

function StatusPickerDialog({
  open,
  onClose,
  studentId,
  currentStatus,
}: StatusPickerDialogProps) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<EnrollmentStatus>(currentStatus);
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      studentApi.updateStatus(studentId, {
        enrollment_status: selected,
        reason: reason || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["student", studentId] });
      onClose();
    },
  });

  const needsReason = selected === "banned" || selected === "unenrolled";

  function handleClose() {
    setSelected(currentStatus);
    setReason("");
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change Enrollment Status</DialogTitle>
          <DialogDescription>
            Select the new enrollment status for this student.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {(Object.keys(ENROLLMENT_STATUS_CONFIG) as EnrollmentStatus[]).map(
            (status) => (
              <button
                key={status}
                type="button"
                onClick={() => setSelected(status)}
                className={cn(
                  "w-full rounded-lg border p-3 text-left text-sm transition-colors",
                  selected === status
                    ? "border-primary bg-primary/5 font-semibold text-primary"
                    : "border-border hover:bg-muted/40",
                )}
              >
                {STATUS_EMOJI[status]}
              </button>
            ),
          )}
        </div>

        {needsReason && (
          <div className="space-y-1.5">
            <Label htmlFor="status-reason">Reason (optional)</Label>
            <Input
              id="status-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the reason for this status change…"
            />
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Saving…" : "Save Status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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
          student={topUpStudent}
        />
      )}

      {statusPickerState && (
        <StatusPickerDialog
          open={!!statusPickerState}
          onClose={() => setStatusPickerState(null)}
          studentId={statusPickerState.studentId}
          currentStatus={statusPickerState.current}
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
