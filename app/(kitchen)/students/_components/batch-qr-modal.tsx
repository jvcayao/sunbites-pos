"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { getSchoolYear } from "@/lib/format";
import { fetchAuthorizedImageUrl } from "@/lib/api/photos";
import { cn } from "@/lib/utils";
import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CanteenIdCard } from "@/components/students/canteen-id-card";

import type { Student } from "@/types/student";

// ---------------------------------------------------------------------------
// BatchQrModal
// ---------------------------------------------------------------------------

interface BatchQrModalProps {
  open: boolean;
  onClose: () => void;
  students: Student[];
}

function usePhotoSrc(photoUrl: string | null | undefined): string | null {
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!photoUrl) return;
    let objectUrl: string | null = null;
    fetchAuthorizedImageUrl(photoUrl)
      .then((url) => {
        objectUrl = url;
        setPhotoSrc(url);
      })
      .catch(() => {});
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoUrl]);

  return photoSrc;
}

function PrintCard({ student }: { student: Student }) {
  const photoSrc = usePhotoSrc(student.photo_url);

  const parts = student.enrollment_date?.split("-") ?? [];
  const enrolledFormatted =
    parts.length === 3 ? `${parts[1]}/${parts[2]}/${parts[0]}` : null;

  return (
    <CanteenIdCard
      variant="print"
      photoSrc={photoSrc}
      fullName={student.full_name}
      initial={student.first_name.charAt(0).toUpperCase()}
      gradeLevel={student.grade_level}
      studentType={student.student_type}
      studentTypeLabel={student.student_type_label}
      enrolledFormatted={enrolledFormatted}
      schoolYearLabel={
        student.enrollment_date ? getSchoolYear(student.enrollment_date) : null
      }
      qrValue={student.qr_code}
    />
  );
}

function QrCard({ student }: { student: Student }) {
  const photoSrc = usePhotoSrc(student.photo_url);

  const parts = student.enrollment_date?.split("-") ?? [];
  const enrolledFormatted =
    parts.length === 3 ? `${parts[1]}/${parts[2]}/${parts[0]}` : null;

  return (
    <CanteenIdCard
      variant="preview"
      photoSrc={photoSrc}
      fullName={student.full_name}
      initial={student.first_name.charAt(0).toUpperCase()}
      gradeLevel={student.grade_level}
      studentType={student.student_type}
      studentTypeLabel={student.student_type_label}
      enrolledFormatted={enrolledFormatted}
      schoolYearLabel={
        student.enrollment_date ? getSchoolYear(student.enrollment_date) : null
      }
      qrValue={student.qr_code}
    />
  );
}

const DIALOG_WIDTH_CLASS: Record<1 | 2 | 3 | 4, string> = {
  1: "sm:max-w-sm",
  2: "sm:max-w-xl",
  3: "sm:max-w-2xl",
  4: "sm:max-w-4xl",
};

const GRID_COLS_CLASS: Record<1 | 2 | 3 | 4, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

export function BatchQrModal({ open, onClose, students }: BatchQrModalProps) {
  const [cols, setCols] = useState<1 | 2 | 3 | 4>(4);

  // Rendered directly on <body> (via portal below) so window.print() only
  // shows the cards -- not the dialog chrome.
  const cardGrid = (
    <div id="qr-print-root">
      <style>{`
        @media screen { #qr-print-root { display: none !important; } }
        @media print {
          body * { visibility: hidden; }
          #qr-print-root { visibility: visible; position: absolute; top: 0; left: 0; width: 100%; background: white; }
          #qr-print-root * { visibility: visible; }
        }
      `}</style>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, 53.98mm)`,
          gap: "4mm",
          padding: "8mm",
          justifyContent: "center",
        }}
      >
        {students.map((s) => (
          <PrintCard key={s.id} student={s} />
        ))}
      </div>
    </div>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className={DIALOG_WIDTH_CLASS[cols]}>
          <DialogHeader>
            <DialogTitle>
              Print QR Codes ({students.length} selected)
            </DialogTitle>
          </DialogHeader>

          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Cards per row:
            </span>
            {([4, 3, 2, 1] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCols(n)}
                className={cn(
                  "rounded-lg border px-3 py-1 text-sm",
                  cols === n
                    ? "border-primary bg-primary/5 text-primary font-semibold"
                    : "border-border hover:bg-muted/40",
                )}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Screen preview — portrait card aspect ratio */}
          <div className="overflow-y-auto max-h-[60vh]">
            <div
              className={cn(
                "grid gap-3 mt-2 justify-items-center",
                GRID_COLS_CLASS[cols],
              )}
            >
              {students.map((s) => (
                <div key={s.id} className="w-[152px] h-[240px]">
                  <QrCard student={s} />
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Print All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Print portal — rendered outside the dialog, at actual ID card mm dimensions */}
      {open && createPortal(cardGrid, document.body)}
    </>
  );
}
