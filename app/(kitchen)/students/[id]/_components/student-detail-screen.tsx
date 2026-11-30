"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  ChevronLeft,
  MoreHorizontal,
  Pencil,
  Printer,
  RefreshCw,
} from "lucide-react";
import { QRCode } from "react-qr-code";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { studentApi } from "@/lib/api/students";
import { getSchoolYear, parsePositiveInt } from "@/lib/format";

import { CameraModal } from "./camera-modal";
import { ChangeTypeDialog } from "./change-type-dialog";
import { ContactsTab } from "./contacts-tab";
import { DetailSkeleton } from "./detail-skeleton";
import { EditProfileForm } from "./edit-profile-form";
import { InfoRow } from "./info-row";
import { OrderHistoryTab } from "./order-history-tab";
import { PaymentTab } from "./payment-tab";
import { SettleCreditDialog } from "./settle-credit-dialog";
import { WaiveCreditDialog } from "./waive-credit-dialog";
import { WalletTab } from "./wallet-tab";
import { useAuthStore } from "@/lib/store/auth";
import { getCardAccentColors } from "@/lib/utils/card-accent-colors";
import { cn } from "@/lib/utils";
import { WalletTopUpModal } from "@/components/students/wallet-top-up-modal";
import {
  StatusPickerDialog,
  ENROLLMENT_STATUS_CONFIG,
} from "@/components/students/status-picker-dialog";

import type { ApiError } from "@/types/auth";
import type { UpdateStudentPayload } from "@/types/student";

// ---------------------------------------------------------------------------
// Month helpers
// ---------------------------------------------------------------------------

const MONTH_TO_NUMBER: Record<string, number> = {
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  january: 1,
  february: 2,
  march: 3,
};

export function monthToNumber(month: string): number {
  return MONTH_TO_NUMBER[month] ?? 1;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function StudentDetailScreen({ rawId }: { rawId: string }) {
  const studentId = parsePositiveInt(rawId);
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const canTogglePayment =
    user?.roles.includes("admin") === true ||
    user?.roles.includes("manager") === true;

  const canManageStatus =
    user?.roles.includes("admin") === true ||
    user?.roles.includes("manager") === true;

  // Waiving destroys a receivable rather than collecting it — admin only, matching the
  // `role:admin` middleware on POST /students/{student}/credit/waive.
  const canWaiveCredit = user?.roles.includes("admin") === true;

  const canChangeType =
    user?.roles.includes("admin") === true ||
    user?.roles.includes("manager") === true ||
    user?.roles.includes("supervisor") === true;

  const canDeleteStudent = user?.roles.includes("admin") === true;

  const [showTopUp, setShowTopUp] = useState(false);
  const [showSettleCredit, setShowSettleCredit] = useState(false);
  const [showWaiveCredit, setShowWaiveCredit] = useState(false);
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [showChangeType, setShowChangeType] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editErrors, setEditErrors] = useState<Record<string, string[]>>({});
  const [photoObjectUrl, setPhotoObjectUrl] = useState<string | null>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["student", studentId],
    queryFn: () => studentApi.show(studentId!),
    enabled: studentId !== null,
  });

  const student = data?.student;
  const displayQr = qrCode ?? student?.qr_code ?? "";

  const regenerateQrMutation = useMutation({
    mutationFn: () => studentApi.regenerateQr(studentId!),
    onSuccess: (result) => {
      setQrCode(result.qr_code);
      queryClient.invalidateQueries({ queryKey: ["student", studentId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => studentApi.destroy(studentId!),
    onSuccess: () => {
      router.push("/students");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateStudentPayload) =>
      studentApi.update(studentId!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student", studentId] });
      setIsEditing(false);
      setEditErrors({});
    },
    onError: (err: ApiError) => {
      if (err.errors) setEditErrors(err.errors as Record<string, string[]>);
    },
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: (file: File) => studentApi.uploadPhoto(studentId!, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student", studentId] });
      toast.success("Photo updated.");
    },
    onError: () => {
      toast.error("Failed to upload photo.");
    },
  });

  useEffect(() => {
    if (!student?.photo_url) return;

    let objectUrl: string | null = null;
    const { token, activeBranch } = useAuthStore.getState();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (activeBranch) headers["X-Branch-Id"] = String(activeBranch.id);

    fetch(student.photo_url, { headers })
      .then((r) => r.blob())
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setPhotoObjectUrl(objectUrl);
      })
      .catch(() => {});

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [student?.photo_url]);

  if (studentId === null) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-border bg-card px-6 py-10 text-center">
          <p className="text-sm text-destructive">Invalid student ID.</p>
        </div>
      </div>
    );
  }

  if (isLoading) return <DetailSkeleton />;

  if (isError || !student) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-border bg-card px-6 py-10 text-center">
          <p className="text-sm text-destructive">
            Failed to load student. Please try again.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => router.push("/students")}
          >
            Back to Students
          </Button>
        </div>
      </div>
    );
  }

  const statusConfig = ENROLLMENT_STATUS_CONFIG[student.enrollment_status];
  const printColors = getCardAccentColors(student.student_type);

  return (
    <div className="p-6 space-y-6">
      <style>{`
        .print-only { display: none; }
        @media print {
          @page { size: 53.98mm 85.6mm portrait; margin: 0; }
          .no-print { display: none !important; }
          body { visibility: hidden; }
          .print-only {
            display: flex !important;
            visibility: visible;
            position: fixed;
            top: 0; left: 0;
            width: 100vw; min-height: 100vh;
            justify-content: center;
            align-items: flex-start;
            padding: 0;
            background: white;
            z-index: 9999;
          }
          .print-only * { visibility: visible; }
        }
      `}</style>

      {/* Print-only canteen ID card */}
      <div className="print-only">
        <div
          data-qr-card
          style={{
            width: "53.98mm",
            height: "85.6mm",
            display: "flex",
            flexDirection: "column",
            border: `1.5px solid ${printColors.borderColor}`,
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
              backgroundColor: printColors.headerBg,
              padding: "2mm 3mm",
              flexShrink: 0,
              textAlign: "center",
            }}
          >
            <div
              style={{
                color: printColors.headerText,
                fontWeight: 800,
                fontSize: "8px",
                letterSpacing: "0.3px",
              }}
            >
              🍽 SUNBITES KITCHEN
            </div>
            <div
              style={{
                color: printColors.headerSubText,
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
            {photoObjectUrl ? (
              <img
                src={photoObjectUrl}
                alt={student.full_name}
                style={{
                  width: "18mm",
                  height: "18mm",
                  objectFit: "cover",
                  borderRadius: "2mm",
                  border: `1px solid ${printColors.accentColor}`,
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: "18mm",
                  height: "18mm",
                  borderRadius: "2mm",
                  border: `1px solid ${printColors.accentColor}`,
                  backgroundColor: printColors.avatarBg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "8mm",
                  fontWeight: 800,
                  color: printColors.accentColor,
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
                color: printColors.accentColor,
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
            {student.enrollment_date && (
              <p style={{ fontSize: "6.5px", color: "#444", margin: 0 }}>
                Enrolled:{" "}
                {(() => {
                  const p = student.enrollment_date.split("-");
                  return `${p[1]}/${p[2]}/${p[0]}`;
                })()}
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
                value={displayQr || "placeholder"}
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
              {displayQr}
            </p>
          </div>

          {/* Footer */}
          <div
            style={{
              flexShrink: 0,
              backgroundColor: printColors.footerBg,
              borderTop: `1px solid ${printColors.footerBorder}`,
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
      </div>

      <CameraModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCapture={(file) => uploadPhotoMutation.mutate(file)}
      />

      {/* Back + actions */}
      <div className="flex items-center justify-between no-print">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/students")}
        >
          <ChevronLeft className="h-4 w-4 mr-1" aria-hidden="true" />
          Students
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="icon"
                aria-label="Student actions"
              />
            }
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canManageStatus && (
              <DropdownMenuItem onClick={() => setShowStatusPicker(true)}>
                Change Enrollment Status
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setShowTopUp(true)}>
              Top Up Wallet
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.print()}>
              Print QR Code
            </DropdownMenuItem>
            {canWaiveCredit && Number(student.credit_balance ?? 0) > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setShowWaiveCredit(true)}
                >
                  Waive Credit
                </DropdownMenuItem>
              </>
            )}
            {canDeleteStudent && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  Remove Student
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Header card */}
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              {photoObjectUrl ? (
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
              {uploadPhotoMutation.isPending ? (
                <div className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center">
                  <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setCameraModalOpen(true)}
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
                  if (file) uploadPhotoMutation.mutate(file);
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
                    onClick={() => setShowChangeType(true)}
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
              <span className="text-xs text-muted-foreground block">
                Wallet
              </span>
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
            <Button type="button" size="sm" onClick={() => setShowTopUp(true)}>
              + Top Up
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              aria-label="Print QR Code"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="profile" className="flex-col">
        <TabsList className="no-print w-full justify-start h-auto">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="wallet">Wallet</TabsTrigger>
          <TabsTrigger value="orders">Order History</TabsTrigger>
          <TabsTrigger value="payment">Payment</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile">
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  Personal Information
                </h2>
                {!isEditing ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setIsEditing(true)}
                  >
                    Edit Profile
                  </Button>
                ) : null}
              </div>

              {isEditing ? (
                <EditProfileForm
                  student={student}
                  onSubmit={(payload) => updateMutation.mutate(payload)}
                  onCancel={() => {
                    setIsEditing(false);
                    setEditErrors({});
                  }}
                  isPending={updateMutation.isPending}
                  errors={editErrors}
                />
              ) : (
                <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                  <div className="divide-y divide-border">
                    <InfoRow label="First Name" value={student.first_name} />
                    <InfoRow label="Last Name" value={student.last_name} />
                    <InfoRow label="Grade Level" value={student.grade_level} />
                    <InfoRow label="Section" value={student.section} />
                    <InfoRow label="Birthday" value={student.birthday} />
                  </div>
                  <div className="divide-y divide-border">
                    <InfoRow
                      label="Student Number"
                      value={student.student_number ?? "—"}
                    />
                    <InfoRow
                      label="Student Type"
                      value={student.student_type_label}
                    />
                    <InfoRow label="Allergies" value={student.allergies} />
                    <InfoRow label="Notes" value={student.notes} />
                  </div>
                </div>
              )}
            </div>

            {/* QR Code */}
            <div className="rounded-xl border border-border bg-card p-5 flex flex-col items-center gap-4">
              <h2 className="self-start text-xs font-extrabold uppercase tracking-wider text-muted-foreground pb-2 border-b border-border w-full">
                QR Code
              </h2>
              <QRCode value={displayQr || "placeholder"} size={180} />
              <p className="text-xs font-mono text-muted-foreground">
                QR ID: {displayQr}
              </p>
              <div className="flex gap-2 flex-wrap justify-center no-print">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  aria-label="Print QR Code"
                >
                  <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Print QR Code
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  aria-label="Download QR Code"
                >
                  Download PNG
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => regenerateQrMutation.mutate()}
                  disabled={regenerateQrMutation.isPending}
                  aria-label="Regenerate QR Code"
                >
                  <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {regenerateQrMutation.isPending
                    ? "Regenerating…"
                    : "Regenerate QR Code"}
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Contacts Tab */}
        <TabsContent value="contacts">
          <div className="mt-4 rounded-xl border border-border bg-card p-5">
            <ContactsTab
              studentId={student.id}
              canManageContacts={
                user?.roles.includes("admin") === true ||
                user?.roles.includes("manager") === true ||
                user?.roles.includes("supervisor") === true
              }
              canResendActivation={
                user?.roles.includes("admin") === true ||
                user?.roles.includes("manager") === true
              }
            />
          </div>
        </TabsContent>

        {/* Wallet Tab — unified ledger (wallet + credit), Spec 14 */}
        <TabsContent value="wallet">
          <WalletTab
            studentId={student.id}
            walletBalance={Number(student.wallet_balance ?? 0)}
            creditBalance={Number(student.credit_balance ?? 0)}
            onTopUp={() => setShowTopUp(true)}
          />
        </TabsContent>

        {/* Order History Tab */}
        <TabsContent value="orders">
          <OrderHistoryTab studentId={studentId} />
        </TabsContent>

        {/* Payment Tab */}
        <TabsContent value="payment">
          <div className="mt-4 rounded-xl border border-border bg-card p-5">
            <PaymentTab
              studentId={student.id}
              canToggle={canTogglePayment}
              studentType={student.student_type}
            />
          </div>
        </TabsContent>

        {/* Logs Tab */}
        <TabsContent value="logs">
          <div className="mt-4 rounded-xl border border-border bg-card p-5">
            {data?.activity_logs && data.activity_logs.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">
                        Date
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">
                        Actor
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">
                        Event
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.activity_logs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b border-border hover:bg-muted/20"
                      >
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {new Date(log.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-3 py-2">
                          {log.causer_name ?? "System"}
                        </td>
                        <td className="px-3 py-2">{log.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No activity logs yet.
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Modals */}
      <SettleCreditDialog
        open={showSettleCredit}
        onClose={() => setShowSettleCredit(false)}
        studentId={studentId!}
        outstandingCredit={Number(student.credit_balance ?? 0)}
        walletBalance={Number(student.wallet_balance ?? 0)}
      />

      <WaiveCreditDialog
        open={showWaiveCredit}
        onClose={() => setShowWaiveCredit(false)}
        studentId={studentId!}
        outstandingCredit={Number(student.credit_balance ?? 0)}
      />

      <WalletTopUpModal
        open={showTopUp}
        onClose={() => setShowTopUp(false)}
        studentId={studentId!}
        currentBalance={Number(student.wallet_balance ?? 0)}
        creditBalance={Number(student.credit_balance ?? 0)}
        onSettleCredit={() => setShowSettleCredit(true)}
        idPrefix="detail-topup"
        resetOnSuccess={false}
        invalidateKeys={[["student", studentId!]]}
      />

      <StatusPickerDialog
        open={showStatusPicker}
        onClose={() => setShowStatusPicker(false)}
        studentId={student.id}
        currentStatus={student.enrollment_status}
        idPrefix="detail-status"
        invalidateKeys={[["student", student.id]]}
      />

      <ChangeTypeDialog
        open={showChangeType}
        onClose={() => setShowChangeType(false)}
        studentId={student.id}
        currentType={student.student_type}
      />

      <Dialog
        open={showDeleteConfirm}
        onOpenChange={(o) => !o && setShowDeleteConfirm(false)}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Remove {student.full_name}?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. The student record will be
              permanently deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Removing…" : "Remove Student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
