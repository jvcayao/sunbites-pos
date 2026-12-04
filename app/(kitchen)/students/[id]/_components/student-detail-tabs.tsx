import { QRCode } from "react-qr-code";
import { Printer, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InfoRow } from "@/components/shared/info-row";

import { ContactsTab } from "./contacts-tab";
import { EditProfileForm } from "./edit-profile-form";
import { OrderHistoryTab } from "./order-history-tab";
import { PaymentTab } from "./payment-tab";
import { WalletTab } from "./wallet-tab";

import type {
  Student,
  StudentShowResponse,
  UpdateStudentPayload,
} from "@/types/student";

interface StudentDetailTabsProps {
  student: Student;
  studentId: number;
  isEditing: boolean;
  onEditClick: () => void;
  onEditSubmit: (payload: UpdateStudentPayload) => void;
  onEditCancel: () => void;
  isSavingEdit: boolean;
  editErrors: Record<string, string[]>;
  onTopUp: () => void;
  displayQr: string;
  onRegenerateQr: () => void;
  isRegeneratingQr: boolean;
  canTogglePayment: boolean;
  canManageContacts: boolean;
  canResendActivation: boolean;
  activityLogs: StudentShowResponse["activity_logs"] | undefined;
}

export function StudentDetailTabs({
  student,
  studentId,
  isEditing,
  onEditClick,
  onEditSubmit,
  onEditCancel,
  isSavingEdit,
  editErrors,
  onTopUp,
  displayQr,
  onRegenerateQr,
  isRegeneratingQr,
  canTogglePayment,
  canManageContacts,
  canResendActivation,
  activityLogs,
}: StudentDetailTabsProps) {
  return (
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
                  onClick={onEditClick}
                >
                  Edit Profile
                </Button>
              ) : null}
            </div>

            {isEditing ? (
              <EditProfileForm
                student={student}
                onSubmit={onEditSubmit}
                onCancel={onEditCancel}
                isPending={isSavingEdit}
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
                onClick={onRegenerateQr}
                disabled={isRegeneratingQr}
                aria-label="Regenerate QR Code"
              >
                <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {isRegeneratingQr ? "Regenerating…" : "Regenerate QR Code"}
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
            canManageContacts={canManageContacts}
            canResendActivation={canResendActivation}
          />
        </div>
      </TabsContent>

      {/* Wallet Tab — unified ledger (wallet + credit), Spec 14 */}
      <TabsContent value="wallet">
        <WalletTab
          studentId={student.id}
          walletBalance={Number(student.wallet_balance ?? 0)}
          creditBalance={Number(student.credit_balance ?? 0)}
          onTopUp={onTopUp}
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
          {activityLogs && activityLogs.length > 0 ? (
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
                  {activityLogs.map((log) => (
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
  );
}
