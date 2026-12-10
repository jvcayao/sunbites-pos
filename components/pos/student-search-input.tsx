"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { cn } from "@/lib/utils";
import { posStudentApi } from "@/lib/api/pos-students";
import { ChangeStudentDialog } from "@/components/pos/change-student-dialog";
import { SearchResultsDropdown } from "@/components/pos/search-results-dropdown";
import { SelectedStudentCard } from "@/components/pos/selected-student-card";
import { StudentNotFoundDialog } from "@/components/pos/student-not-found-dialog";

import type { ApiError } from "@/types/auth";
import type { PosStudent, PosStudentSearchResult } from "@/types/order";

const QR_PATTERN = /^SB-[A-Za-z0-9]{12}$/;

interface Props {
  onStudentSelected: (student: PosStudent | null) => void;
  onWalkIn: () => void;
  selectedStudent: PosStudent | null;
  isWalkIn: boolean;
}

export function StudentSearchInput({
  onStudentSelected,
  onWalkIn,
  selectedStudent,
  isWalkIn,
}: Props) {
  const [inputValue, setInputValue] = useState("");
  const [searchResults, setSearchResults] = useState<PosStudentSearchResult[]>(
    [],
  );
  const [showDropdown, setShowDropdown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingQrStudent, setPendingQrStudent] = useState<PosStudent | null>(
    null,
  );
  const [showNotFoundDialog, setShowNotFoundDialog] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const lastKeyTimeRef = useRef<number>(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scanBufferRef = useRef<string>("");
  const globalScanLastKeyRef = useRef<number>(0);
  const selectedStudentRef = useRef<PosStudent | null>(selectedStudent);

  useEffect(() => {
    selectedStudentRef.current = selectedStudent;
  }, [selectedStudent]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const lookupMutation = useMutation({
    mutationFn: posStudentApi.lookup,
    onSuccess: (result) => {
      if (result.student) {
        onStudentSelected(result.student);
        setInputValue("");
        setShowDropdown(false);
        setSearchResults([]);
        setError(null);
        setTimeout(() => inputRef.current?.focus(), 50);
      } else if (result.students) {
        setSearchResults(result.students);
        setShowDropdown(true);
        setError(null);
      }
    },
    onError: (err: ApiError) => {
      setError(err.message ?? "Student not found.");
      setSearchResults([]);
      setShowDropdown(false);
    },
  });

  const fullStudentMutation = useMutation({
    mutationFn: (studentId: number) => posStudentApi.show(studentId),
    onSuccess: ({ student }) => {
      onStudentSelected(student);
      setInputValue("");
      setShowDropdown(false);
      setSearchResults([]);
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    },
    onError: (err: ApiError) => {
      setError(err.message ?? "Failed to fetch student data.");
    },
  });

  const globalQrLookupMutation = useMutation({
    mutationFn: posStudentApi.lookup,
    onSuccess: (result) => {
      setInputValue("");
      setShowDropdown(false);
      setSearchResults([]);
      if (!result.student) {
        setShowNotFoundDialog(true);
        return;
      }
      const incoming = result.student;
      if (incoming.enrollment_status !== "enrolled") {
        setError(
          incoming.full_name + " is not enrolled and cannot make purchases.",
        );
        return;
      }
      if (selectedStudentRef.current) {
        setPendingQrStudent(incoming);
      } else {
        onStudentSelected(incoming);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    },
    onError: () => {
      setShowNotFoundDialog(true);
    },
  });

  const globalQrLookupRef = useRef(globalQrLookupMutation);
  useEffect(() => {
    globalQrLookupRef.current = globalQrLookupMutation;
  });

  useEffect(() => {
    const SCAN_THRESHOLD_MS = 100;
    // A rapid run this long can only come from a scanner. Shorter runs fall
    // through to the manual search path so typing is never read as a scan.
    const MIN_BURST_LENGTH = 8;

    function handleGlobalKeyDown(e: KeyboardEvent) {
      const now = performance.now();
      const elapsed = now - globalScanLastKeyRef.current;
      globalScanLastKeyRef.current = now;

      if (e.key.length === 1) {
        const isBurstKey = elapsed < SCAN_THRESHOLD_MS;

        // A scan's leading character is indistinguishable from a keystroke by
        // timing, so it must seed the buffer — discarding it truncated every
        // scanned code, so the lookup was never even sent.
        scanBufferRef.current = isBurstKey
          ? scanBufferRef.current + e.key
          : e.key;

        // Suppress only confirmed burst characters from the DOM. The seeding
        // character still reaches the input so manual typing stays visible.
        if (isBurstKey) {
          e.preventDefault();
        }
        return;
      }

      if (e.key !== "Enter") {
        return;
      }

      const buffer = scanBufferRef.current;
      scanBufferRef.current = "";

      const isStudentQr = QR_PATTERN.test(buffer);
      if (!isStudentQr && buffer.length < MIN_BURST_LENGTH) {
        // Manual typing — let the input's own Enter handler run the search.
        return;
      }

      // Consume the scan completely: the seeding character the browser typed
      // into the input must not also fire a name search on this same Enter.
      e.preventDefault();
      e.stopPropagation();
      setInputValue("");
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

      if (isStudentQr) {
        globalQrLookupRef.current.mutate({ type: "qr", value: buffer });
      } else {
        // Scanner fired but the code is not a student QR — show Not Found dialog.
        setShowNotFoundDialog(true);
      }
    }

    // Capture phase: this must run before the input's own React onKeyDown so a
    // consumed scan can stop it from also searching the seeding character.
    document.addEventListener("keydown", handleGlobalKeyDown, true);
    return () =>
      document.removeEventListener("keydown", handleGlobalKeyDown, true);
  }, []);

  function handleSelectFromDropdown(student: PosStudentSearchResult) {
    setShowDropdown(false);
    setSearchResults([]);
    fullStudentMutation.mutate(student.id);
  }

  function fireDebouncedLookup(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;

    // Scanners that type slower than the burst threshold and send no Enter
    // terminator deliver the code here as ordinary input. Route by the shape
    // of the value, not by how it arrived, or a scan becomes a name search.
    lookupMutation.mutate({
      type: QR_PATTERN.test(trimmed) ? "qr" : "search",
      value: trimmed,
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const now = Date.now();
    const timeSinceLast = now - lastKeyTimeRef.current;
    lastKeyTimeRef.current = now;

    const isScanner = timeSinceLast < 100;

    if (e.key === "Enter") {
      e.preventDefault();
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

      const value = inputValue.trim();
      if (!value) return;

      if (QR_PATTERN.test(value)) {
        lookupMutation.mutate({ type: "qr", value });
      } else {
        lookupMutation.mutate({ type: "search", value });
      }
      return;
    }

    if (!isScanner) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        if (inputRef.current?.value.trim()) {
          fireDebouncedLookup(inputRef.current.value);
        }
      }, 300);
    }
  }

  function handleBlur() {
    // Delay re-focus to allow dropdown clicks to register
    setTimeout(() => {
      if (!containerRef.current?.contains(document.activeElement)) {
        setShowDropdown(false);
      }
      inputRef.current?.focus();
    }, 50);
  }

  const isPending = lookupMutation.isPending || fullStudentMutation.isPending;

  return (
    <>
      {isWalkIn ? (
        <div className="rounded-xl border border-border bg-amber-50 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">🚶</span>
              <div>
                <p className="font-semibold text-foreground">
                  Walk-in Customer
                </p>
                <p className="text-sm text-muted-foreground">
                  No student account attached
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStudentSelected(null)}
              className="rounded px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Switch to Student
            </button>
          </div>
        </div>
      ) : selectedStudent ? (
        <SelectedStudentCard
          student={selectedStudent}
          onClear={() => onStudentSelected(null)}
        />
      ) : (
        <div ref={containerRef} className="relative">
          <div className="relative">
            <input
              ref={inputRef}
              id="pos-qr-input"
              type="text"
              autoComplete="off"
              aria-label="Scan QR code or search for a student"
              aria-describedby={error ? "pos-qr-input-error" : undefined}
              placeholder="Scan QR code or type student name / number…"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={handleBlur}
              disabled={isPending}
              className={cn(
                "w-full rounded-xl border bg-background px-4 py-3 text-sm outline-none transition-colors",
                "placeholder:text-muted-foreground",
                "focus:border-ring focus:ring-3 focus:ring-ring/30",
                error ? "border-destructive" : "border-input",
                isPending && "cursor-wait opacity-70",
              )}
            />
            {isPending && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            )}
          </div>

          {error && (
            <p
              id="pos-qr-input-error"
              role="alert"
              className="mt-1.5 text-xs text-destructive"
            >
              {error}
            </p>
          )}

          {showDropdown && (
            <SearchResultsDropdown
              results={searchResults}
              onSelect={handleSelectFromDropdown}
            />
          )}

          <div className="mt-2 flex items-center gap-3">
            <p className="text-xs text-muted-foreground">
              Press{" "}
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-xs">
                Enter
              </kbd>{" "}
              to search
            </p>
            <span className="text-xs text-muted-foreground">—</span>
            <button
              type="button"
              onClick={onWalkIn}
              className="text-xs font-medium text-primary underline-offset-2 hover:underline"
            >
              Walk-in customer
            </button>
          </div>
        </div>
      )}

      {pendingQrStudent && selectedStudent && (
        <ChangeStudentDialog
          currentStudent={selectedStudent}
          newStudent={pendingQrStudent}
          onConfirm={() => {
            onStudentSelected(pendingQrStudent);
            setPendingQrStudent(null);
            setTimeout(() => inputRef.current?.focus(), 50);
          }}
          onCancel={() => setPendingQrStudent(null)}
        />
      )}

      <StudentNotFoundDialog
        open={showNotFoundDialog}
        onClose={() => {
          setShowNotFoundDialog(false);
          setTimeout(() => inputRef.current?.focus(), 50);
        }}
      />
    </>
  );
}
