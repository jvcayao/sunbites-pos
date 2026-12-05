"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { studentApi } from "@/lib/api/students";
import { studentKeys, studentQueries } from "@/lib/queries/students";
import { getSchoolYear, parsePositiveInt } from "@/lib/format";
import { fetchAuthorizedImageUrl } from "@/lib/api/photos";

import { CameraModal } from "./camera-modal";
import { ChangeTypeDialog } from "./change-type-dialog";
import { DeleteStudentDialog } from "./delete-student-dialog";
import { DetailSkeleton } from "./detail-skeleton";
import { SettleCreditDialog } from "./settle-credit-dialog";
import { StudentActionsMenu } from "./student-actions-menu";
import { StudentDetailTabs } from "./student-detail-tabs";
import { StudentHeaderCard } from "./student-header-card";
import { WaiveCreditDialog } from "./waive-credit-dialog";
import { useAuthStore } from "@/lib/store/auth";
import { can } from "@/lib/permissions";
import { CanteenIdCard } from "@/components/students/canteen-id-card";
import { WalletTopUpModal } from "@/components/students/wallet-top-up-modal";
import {
  StatusPickerDialog,
  ENROLLMENT_STATUS_CONFIG,
} from "@/components/students/status-picker-dialog";

import type { ApiError } from "@/types/auth";
import type { UpdateStudentPayload } from "@/types/student";

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function StudentDetailScreen({ rawId }: { rawId: string }) {
  const studentId = parsePositiveInt(rawId);
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const canTogglePayment = can(user, "students.toggle-payment");

  const canManageStatus = can(user, "students.manage-status");

  // Waiving destroys a receivable rather than collecting it — admin only, matching the
  // `role:admin` middleware on POST /students/{student}/credit/waive.
  const canWaiveCredit = can(user, "students.waive-credit");

  const canChangeType = can(user, "students.change-type");

  const canDeleteStudent = can(user, "students.delete");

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

  const { data, isLoading, isError } = useQuery(
    studentQueries.detail(studentId),
  );

  const student = data?.student;
  const displayQr = qrCode ?? student?.qr_code ?? "";

  const regenerateQrMutation = useMutation({
    mutationFn: () => studentApi.regenerateQr(studentId!),
    onSuccess: (result) => {
      setQrCode(result.qr_code);
      queryClient.invalidateQueries({
        queryKey: studentKeys.detail(studentId),
      });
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
      queryClient.invalidateQueries({
        queryKey: studentKeys.detail(studentId),
      });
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
      queryClient.invalidateQueries({
        queryKey: studentKeys.detail(studentId),
      });
      toast.success("Photo updated.");
    },
    onError: () => {
      toast.error("Failed to upload photo.");
    },
  });

  useEffect(() => {
    if (!student?.photo_url) return;

    let objectUrl: string | null = null;
    fetchAuthorizedImageUrl(student.photo_url)
      .then((url) => {
        objectUrl = url;
        setPhotoObjectUrl(url);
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
        <CanteenIdCard
          variant="print"
          photoSrc={photoObjectUrl}
          fullName={student.full_name}
          initial={student.first_name.charAt(0).toUpperCase()}
          gradeLevel={student.grade_level}
          studentType={student.student_type}
          studentTypeLabel={student.student_type_label}
          enrolledFormatted={
            student.enrollment_date
              ? (() => {
                  const p = student.enrollment_date.split("-");
                  return `${p[1]}/${p[2]}/${p[0]}`;
                })()
              : null
          }
          schoolYearLabel={
            student.enrollment_date
              ? getSchoolYear(student.enrollment_date)
              : null
          }
          qrValue={displayQr || "placeholder"}
          qrDisplayText={displayQr}
        />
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

        <StudentActionsMenu
          canManageStatus={canManageStatus}
          canWaiveCredit={canWaiveCredit}
          canDeleteStudent={canDeleteStudent}
          hasCreditBalance={Number(student.credit_balance ?? 0) > 0}
          onStatusPicker={() => setShowStatusPicker(true)}
          onTopUp={() => setShowTopUp(true)}
          onPrint={() => window.print()}
          onWaiveCredit={() => setShowWaiveCredit(true)}
          onDeleteConfirm={() => setShowDeleteConfirm(true)}
        />
      </div>

      {/* Header card */}
      <StudentHeaderCard
        student={student}
        photoObjectUrl={photoObjectUrl}
        isUploadingPhoto={uploadPhotoMutation.isPending}
        onCameraClick={() => setCameraModalOpen(true)}
        fileInputRef={fileInputRef}
        onFileChange={(file) => uploadPhotoMutation.mutate(file)}
        statusConfig={statusConfig}
        canChangeType={canChangeType}
        onChangeTypeClick={() => setShowChangeType(true)}
        onTopUpClick={() => setShowTopUp(true)}
        onPrintClick={() => window.print()}
      />

      {/* Tabs */}
      <StudentDetailTabs
        student={student}
        studentId={studentId}
        isEditing={isEditing}
        onEditClick={() => setIsEditing(true)}
        onEditSubmit={(payload) => updateMutation.mutate(payload)}
        onEditCancel={() => {
          setIsEditing(false);
          setEditErrors({});
        }}
        isSavingEdit={updateMutation.isPending}
        editErrors={editErrors}
        onTopUp={() => setShowTopUp(true)}
        displayQr={displayQr}
        onRegenerateQr={() => regenerateQrMutation.mutate()}
        isRegeneratingQr={regenerateQrMutation.isPending}
        canTogglePayment={canTogglePayment}
        canManageContacts={can(user, "students.manage-contacts")}
        canResendActivation={can(user, "students.resend-activation")}
        activityLogs={data?.activity_logs}
      />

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
        invalidateKeys={[studentKeys.detail(studentId!), studentKeys.listAll]}
      />

      <StatusPickerDialog
        open={showStatusPicker}
        onClose={() => setShowStatusPicker(false)}
        studentId={student.id}
        currentStatus={student.enrollment_status}
        idPrefix="detail-status"
        invalidateKeys={[studentKeys.detail(student.id)]}
      />

      <ChangeTypeDialog
        open={showChangeType}
        onClose={() => setShowChangeType(false)}
        studentId={student.id}
        currentType={student.student_type}
      />

      <DeleteStudentDialog
        open={showDeleteConfirm}
        onOpenChange={(o) => !o && setShowDeleteConfirm(false)}
        studentFullName={student.full_name}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={() => deleteMutation.mutate()}
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
