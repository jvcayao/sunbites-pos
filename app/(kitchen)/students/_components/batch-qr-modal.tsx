"use client";

import { startTransition, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useAuthStore } from "@/lib/store/auth";
import { cn } from "@/lib/utils";
import { getCardAccentColors } from "@/lib/utils/card-accent-colors";
import { Printer } from "lucide-react";
import { QRCode } from "react-qr-code";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Student } from "@/types/student";

// ---------------------------------------------------------------------------
// BatchQrModal
// ---------------------------------------------------------------------------

interface BatchQrModalProps {
  open: boolean;
  onClose: () => void;
  students: Student[];
}

function getSchoolYear(enrollmentDate: string): string {
  const [year, month] = enrollmentDate.split("-").map(Number);
  return month >= 6 ? `${year}–${year + 1}` : `${year - 1}–${year}`;
}

function PrintCard({ student }: { student: Student }) {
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

  const colors = getCardAccentColors(student.student_type);

  const parts = student.enrollment_date?.split("-") ?? [];
  const enrolledFormatted =
    parts.length === 3 ? `${parts[1]}/${parts[2]}/${parts[0]}` : null;

  return (
    <div
      data-qr-card
      style={{
        width: "53.98mm",
        height: "85.6mm",
        display: "flex",
        flexDirection: "column",
        border: `1.5px solid ${colors.borderColor}`,
        borderRadius: "3mm",
        overflow: "hidden",
        backgroundColor: "white",
        fontFamily: "sans-serif",
        boxSizing: "border-box",
      }}
    >
      {/* Header */}
      <div
        style={{
          backgroundColor: colors.headerBg,
          padding: "2mm 3mm",
          flexShrink: 0,
          textAlign: "center",
        }}
      >
        <div
          style={{
            color: colors.headerText,
            fontWeight: 800,
            fontSize: "8px",
            letterSpacing: "0.3px",
          }}
        >
          🍽 SUNBITES KITCHEN
        </div>
        <div
          style={{
            color: colors.headerSubText,
            fontSize: "7px",
            marginTop: "0.5mm",
          }}
        >
          Student Canteen ID
        </div>
      </div>

      {/* Body */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "3mm 3mm 2mm",
          gap: "1.5mm",
          overflow: "hidden",
        }}
      >
        {photoSrc ? (
          <img
            src={photoSrc}
            alt={student.full_name}
            style={{
              width: "18mm",
              height: "18mm",
              objectFit: "cover",
              borderRadius: "2mm",
              border: `1px solid ${colors.accentColor}`,
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            style={{
              width: "18mm",
              height: "18mm",
              borderRadius: "2mm",
              border: `1px solid ${colors.accentColor}`,
              backgroundColor: colors.avatarBg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "8mm",
              fontWeight: 800,
              color: colors.accentColor,
              flexShrink: 0,
            }}
          >
            {student.first_name.charAt(0).toUpperCase()}
          </div>
        )}
        <p
          style={{
            fontWeight: 700,
            fontSize: "9px",
            textAlign: "center",
            margin: 0,
            color: "#111",
          }}
        >
          {student.full_name}
        </p>
        <p
          style={{
            color: colors.accentColor,
            fontSize: "8px",
            margin: 0,
            fontWeight: 600,
          }}
        >
          {student.grade_level}
        </p>
        <p style={{ color: "#555", fontSize: "7px", margin: 0 }}>
          🍽 {student.student_type_label}
        </p>
        {enrolledFormatted && (
          <p style={{ fontSize: "6.5px", color: "#444", margin: 0 }}>
            Enrolled: {enrolledFormatted}
          </p>
        )}
        <div
          style={{
            border: "1px solid #e0e0e0",
            borderRadius: "2mm",
            padding: "1.5mm",
            marginTop: "1mm",
          }}
        >
          <QRCode
            value={student.qr_code}
            size={85}
            style={{ width: "22mm", height: "22mm" }}
          />
        </div>
        <p
          style={{
            fontFamily: "monospace",
            fontSize: "5px",
            color: "#888",
            margin: 0,
            textAlign: "center",
          }}
        >
          {student.qr_code}
        </p>
      </div>

      {/* Footer */}
      <div
        style={{
          flexShrink: 0,
          backgroundColor: colors.footerBg,
          borderTop: `1px solid ${colors.footerBorder}`,
          padding: "1.5mm 3mm",
          textAlign: "center",
        }}
      >
        <p style={{ fontSize: "5.5px", color: "#666", margin: 0 }}>
          Scan QR to view wallet balance
          {student.enrollment_date
            ? ` • Valid S.Y. ${getSchoolYear(student.enrollment_date)}`
            : ""}
        </p>
      </div>
    </div>
  );
}

function QrCard({ student }: { student: Student }) {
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

  const colors = getCardAccentColors(student.student_type);

  const parts = student.enrollment_date?.split("-") ?? [];
  const enrolledFormatted =
    parts.length === 3 ? `${parts[1]}/${parts[2]}/${parts[0]}` : null;

  return (
    <div
      data-qr-preview-card
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        borderRadius: "6px",
        border: `2px solid ${colors.borderColor}`,
        overflow: "hidden",
        backgroundColor: "white",
        fontFamily: "sans-serif",
        textAlign: "center",
      }}
    >
      {/* Header */}
      <div
        style={{
          flexShrink: 0,
          backgroundColor: colors.headerBg,
          padding: "4px 6px",
        }}
      >
        <p
          style={{
            color: colors.headerText,
            fontWeight: 800,
            fontSize: "8px",
            letterSpacing: "0.3px",
            margin: 0,
          }}
        >
          🍽 Sunbites Kitchen
        </p>
        <p
          style={{
            color: colors.headerSubText,
            fontSize: "6.5px",
            margin: "1px 0 0",
          }}
        >
          Student Canteen ID
        </p>
      </div>

      {/* Body */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "6px",
          gap: "3px",
          overflow: "hidden",
        }}
      >
        {photoSrc ? (
          <img
            src={photoSrc}
            alt={student.full_name}
            style={{
              width: "44px",
              height: "44px",
              objectFit: "cover",
              borderRadius: "5px",
              border: `2px solid ${colors.borderColor}`,
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "5px",
              border: `2px solid ${colors.borderColor}`,
              backgroundColor: colors.avatarBg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: "16px",
              color: colors.accentColor,
              flexShrink: 0,
            }}
          >
            {student.first_name.charAt(0).toUpperCase()}
          </div>
        )}
        <p
          style={{
            fontWeight: 700,
            fontSize: "9px",
            margin: 0,
            lineHeight: 1.2,
          }}
        >
          {student.full_name}
        </p>
        <p
          style={{
            color: colors.accentColor,
            fontSize: "8px",
            margin: 0,
            fontWeight: 700,
          }}
        >
          {student.grade_level}
        </p>
        <p style={{ color: "#555", fontSize: "7px", margin: 0 }}>
          🍽 {student.student_type_label}
        </p>
        {enrolledFormatted && (
          <p style={{ fontSize: "6.5px", color: "#444", margin: 0 }}>
            Enrolled: {enrolledFormatted}
          </p>
        )}
        <div
          style={{
            border: "1px solid #e0e0e0",
            borderRadius: "5px",
            padding: "3px",
            marginTop: "2px",
          }}
        >
          <QRCode
            value={student.qr_code}
            style={{ width: "58px", height: "58px", display: "block" }}
          />
        </div>
        <p
          style={{
            fontFamily: "monospace",
            fontSize: "5.5px",
            color: "#888",
            margin: 0,
          }}
        >
          {student.qr_code}
        </p>
      </div>

      {/* Footer */}
      <div
        style={{
          flexShrink: 0,
          backgroundColor: colors.footerBg,
          borderTop: `1px solid ${colors.footerBorder}`,
          padding: "3px 4px",
        }}
      >
        <p
          style={{
            fontSize: "5px",
            color: "#666",
            margin: 0,
            textAlign: "center",
          }}
        >
          Scan QR to view wallet balance
          {student.enrollment_date
            ? ` • Valid S.Y. ${getSchoolYear(student.enrollment_date)}`
            : ""}
        </p>
      </div>
    </div>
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
  const [printRoot, setPrintRoot] = useState<HTMLDivElement | null>(null);

  // Mount a dedicated print container directly on <body> so window.print()
  // only shows the cards — not the dialog chrome.
  useEffect(() => {
    if (!open) return;
    const el = document.createElement("div");
    el.id = "qr-print-root";
    document.body.appendChild(el);
    startTransition(() => setPrintRoot(el));
    return () => {
      document.body.removeChild(el);
      startTransition(() => setPrintRoot(null));
    };
  }, [open]);

  const cardGrid = (
    <>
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
    </>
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
      {printRoot && createPortal(cardGrid, printRoot)}
    </>
  );
}
