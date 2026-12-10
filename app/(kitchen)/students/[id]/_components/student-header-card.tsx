import type { RefObject } from "react";
import { Camera, Pencil, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { Student } from "@/types/student";

interface StudentHeaderCardProps {
  student: Student;
  photoObjectUrl: string | null;
  isUploadingPhoto: boolean;
  onCameraClick: () => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileChange: (file: File) => void;
  statusConfig: { className: string; label: string };
  canChangeType: boolean;
  onChangeTypeClick: () => void;
  onTopUpClick: () => void;
  onPrintClick: () => void;
}

export function StudentHeaderCard({
  student,
  photoObjectUrl,
  isUploadingPhoto,
  onCameraClick,
  fileInputRef,
  onFileChange,
  statusConfig,
  canChangeType,
  onChangeTypeClick,
  onTopUpClick,
  onPrintClick,
}: StudentHeaderCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0">
            {photoObjectUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- blob: object URL; next/image does not accept blob URLs
              <img
                src={photoObjectUrl}
                alt={student.full_name}
                className="h-24 w-24 rounded-full object-cover border-2 border-border"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-3xl font-bold text-primary">
                {student.first_name.charAt(0).toUpperCase()}
              </div>
            )}
            {isUploadingPhoto ? (
              <div className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center">
                <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onCameraClick}
                  className="no-print absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
                  aria-label="Take photo with camera"
                  title="Camera"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="no-print absolute bottom-0 left-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted text-muted-foreground shadow-sm hover:bg-muted/80 transition-colors"
                  aria-label="Upload photo from file"
                  title="Upload file"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileChange(file);
                e.target.value = "";
              }}
            />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-foreground">
              {student.full_name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {student.grade_level}
              {student.section ? ` · ${student.section}` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className={statusConfig.className}>
                {statusConfig.label}
              </span>
              <span
                className={cn(
                  "text-[11px] font-bold px-3 py-1 rounded-full border",
                  student.student_type === "subscription"
                    ? "bg-orange-100 text-orange-700 border-orange-300"
                    : "bg-purple-100 text-purple-700 border-purple-300",
                )}
              >
                {student.student_type_label}
              </span>
              {canChangeType && (
                <button
                  type="button"
                  onClick={onChangeTypeClick}
                  className="text-[11px] font-semibold text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
                  aria-label="Change student type"
                >
                  Change
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 no-print">
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-xs text-muted-foreground block">Wallet</span>
            <span className="font-bold">
              ₱{Number(student.wallet_balance ?? 0).toFixed(2)}
            </span>
          </div>
          {Number(student.credit_balance ?? 0) > 0 && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm">
              <span className="text-xs text-destructive block">
                Credit Owed
              </span>
              <span className="font-bold text-destructive">
                ₱{Number(student.credit_balance).toFixed(2)}
              </span>
            </div>
          )}
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-xs text-muted-foreground block">QR ID</span>
            <span className="font-mono text-xs">
              {student.qr_code.slice(0, 12)}
            </span>
          </div>
          <Button type="button" size="sm" onClick={onTopUpClick}>
            + Top Up
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onPrintClick}
            aria-label="Print QR Code"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
