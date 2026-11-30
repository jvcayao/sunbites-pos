"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuthStore } from "@/lib/store/auth";

import type { EnrollmentStatus, Student } from "@/types/student";

import { MonthBadges } from "./month-badges";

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

// ---------------------------------------------------------------------------
// StudentRow
// ---------------------------------------------------------------------------

interface StudentRowProps {
  student: Student;
  selected: boolean;
  onSelect: (student: Student, selected: boolean) => void;
  onTopUp: (student: Student) => void;
  onStatusClick: (student: Student) => void;
  onRemove: (student: Student) => void;
  canTogglePayment: boolean;
  accentColor: string;
}

export function StudentRow({
  student,
  selected,
  onSelect,
  onTopUp,
  onStatusClick,
  onRemove,
  canTogglePayment,
  accentColor,
}: StudentRowProps) {
  const isSubscription = student.student_type === "subscription";
  const statusConfig = ENROLLMENT_STATUS_CONFIG[student.enrollment_status];
  const creditOwed = parseFloat(student.credit_balance) > 0;

  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!student.photo_url) return;
    let objectUrl: string | null = null;
    const { token, activeBranch } = useAuthStore.getState();
    const headers: Record<string, string> = { Accept: "image/*" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (activeBranch) headers["X-Branch-Id"] = String(activeBranch.id);
    fetch(student.photo_url, { headers })
      .then((res) => res.blob())
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setPhotoSrc(objectUrl);
      })
      .catch(() => {});
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [student.photo_url]);

  return (
    <div
      className="rounded-xl border border-border bg-card px-4 py-3 flex items-start gap-3"
      style={{ borderLeftWidth: 4, borderLeftColor: accentColor }}
    >
      <div className="pt-0.5 shrink-0">
        <Checkbox
          checked={selected}
          onCheckedChange={(checked) => onSelect(student, !!checked)}
          aria-label={`Select ${student.full_name}`}
        />
      </div>

      {photoSrc ? (
        <img
          src={photoSrc}
          alt={student.full_name}
          className="h-9 w-9 shrink-0 rounded-full object-cover border border-primary/20"
        />
      ) : (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
          {student.first_name.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-foreground truncate">
            {student.full_name}
          </span>
          <button
            type="button"
            onClick={() => onStatusClick(student)}
            className={statusConfig.className}
          >
            {statusConfig.label}
          </button>
          {creditOwed && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-red-100 text-destructive border-red-300">
              ₱{student.credit_balance} Credit Owed
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          {student.grade_level}
          {student.section ? ` · ${student.section}` : ""}
        </p>
        {isSubscription && (
          <div className="mt-2">
            <MonthBadges
              studentId={student.id}
              payments={student.monthly_payments ?? []}
              canToggle={canTogglePayment}
            />
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 ml-auto flex-wrap justify-end">
        <span className="text-sm font-bold text-foreground tabular-nums">
          ₱{(student.wallet_balance ?? 0).toFixed(2)}
        </span>
        <Link
          href={`/students/${student.id}`}
          className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted/40"
        >
          Edit
        </Link>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onTopUp(student)}
        >
          Wallet
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onRemove(student)}
          className="text-destructive border-destructive/40 hover:bg-destructive/10"
        >
          Remove
        </Button>
      </div>
    </div>
  );
}
