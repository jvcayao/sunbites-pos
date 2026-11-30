"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { AlertCircle, CheckCircle2, Printer, UserPlus } from "lucide-react";
import { QRCode } from "react-qr-code";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { studentApi } from "@/lib/api/students";
import { useAuthStore } from "@/lib/store/auth";
import { getCardAccentColors } from "@/lib/utils/card-accent-colors";

import { BranchSection } from "./branch-section";
import { ContactsSection } from "./contacts-section";
import { EnrollmentTypeSection } from "./enrollment-type-section";
import { PermissionsSection } from "./permissions-section";
import { StudentInfoSection } from "./student-info-section";
import { SubscriptionPeriodSection } from "./subscription-period-section";

import type { ApiError } from "@/types/auth";
import type {
  EnrolledStudentResponse,
  SchoolMonth,
  StudentContactInput,
} from "@/types/student";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SCHOOL_MONTH_VALUES = [
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "january",
  "february",
  "march",
] as const;

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

// Philippine mobile: 09XXXXXXXXX or +639XXXXXXXXX (11 or 13 digits)
const PH_PHONE_RE = /^(\+639|09)\d{9}$/;

const contactSchema = z.object({
  full_name: z.string().min(1, "Full name is required").max(255),
  relationship: z.string().min(1, "Relationship is required"),
  phone: z
    .string()
    .min(1, "Phone is required")
    .regex(PH_PHONE_RE, "Enter a valid PH mobile number (e.g. 09171234567)"),
  address: z.string().min(1, "Address is required").max(500),
  email: z
    .string()
    .email("Valid email required")
    .max(255)
    .optional()
    .or(z.literal("")),
});

export const YEAR_MIN = 2020;
export const YEAR_MAX = 2099;

const enrollSchema = z.object({
  branch_id: z.number({ error: "Branch is required" }),
  student_number: z
    .string()
    .max(50, "Student number is too long")
    .optional()
    .or(z.literal("")),
  first_name: z
    .string()
    .min(1, "First name is required")
    .max(100, "First name is too long"),
  last_name: z
    .string()
    .min(1, "Last name is required")
    .max(100, "Last name is too long"),
  grade_level: z.string().min(1, "Grade level is required"),
  section: z.string().max(100).optional(),
  birthday: z
    .string()
    .min(1, "Birthday is required")
    .refine((v) => {
      const d = new Date(v);
      if (isNaN(d.getTime())) return false;
      const now = new Date();
      const minAge = new Date(
        now.getFullYear() - 20,
        now.getMonth(),
        now.getDate(),
      );
      const maxAge = new Date(
        now.getFullYear() - 2,
        now.getMonth(),
        now.getDate(),
      );
      // Birthday must be between 2 and 20 years ago (school-age children)
      return d >= minAge && d <= maxAge;
    }, "Please enter a valid birthday (student must be 2–20 years old)"),
  student_type: z.enum(["subscription", "non_subscription"], {
    error: "Please select a type",
  }),
  allergies: z.string().max(1000, "Allergies field is too long").optional(),
  notes: z.string().max(1000, "Notes field is too long").optional(),
  contacts: z.array(contactSchema).min(1, "At least one contact is required"),
  signature: z.string().min(1, "Digital signature is required").max(255),
  permission_meals: z
    .boolean()
    .refine((v) => v === true, "This permission is required"),
  permission_dietary: z
    .boolean()
    .refine((v) => v === true, "This permission is required"),
  subscription_start_month: z.enum(SCHOOL_MONTH_VALUES).optional(),
  subscription_start_year: z
    .number()
    .int()
    .min(YEAR_MIN)
    .max(YEAR_MAX)
    .optional(),
  subscription_end_month: z.enum(SCHOOL_MONTH_VALUES).optional(),
  subscription_end_year: z
    .number()
    .int()
    .min(YEAR_MIN)
    .max(YEAR_MAX)
    .optional(),
});

type EnrollFormData = z.infer<typeof enrollSchema>;

// ---------------------------------------------------------------------------
// Default contact shape
// ---------------------------------------------------------------------------

function emptyContact(): StudentContactInput {
  return {
    full_name: "",
    relationship: "",
    phone: "",
    address: "",
    email: "",
  };
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

export function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <h2 className="text-xs font-extrabold uppercase tracking-wider text-primary border-b border-border pb-2">
        {title}
      </h2>
      {children}
    </div>
  );
}

export function FieldError({ error }: { error?: string[] | string }) {
  const msg = Array.isArray(error) ? error[0] : error;
  if (!msg) return null;
  return (
    <p
      role="alert"
      className="mt-1 flex items-center gap-1 text-xs text-destructive"
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {msg}
    </p>
  );
}

export function FormField({
  label,
  htmlFor,
  required,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string[] | string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      <FieldError error={error} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function EnrollmentScreen() {
  const user = useAuthStore((s) => s.user);
  const activeBranch = useAuthStore((s) => s.activeBranch);

  const isAdmin = user?.roles.includes("admin") ?? false;

  const [branchId, setBranchId] = useState<number | null>(
    activeBranch?.id ?? null,
  );
  const [studentType, setStudentType] = useState<
    "subscription" | "non_subscription" | null
  >(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [section, setSection] = useState("");
  const [birthday, setBirthday] = useState("");
  const [allergies, setAllergies] = useState("");
  const [notes, setNotes] = useState("");
  const [contacts, setContacts] = useState<StudentContactInput[]>([
    emptyContact(),
  ]);
  const [permissionMeals, setPermissionMeals] = useState(false);
  const [permissionDietary, setPermissionDietary] = useState(false);
  const [signature, setSignature] = useState("");
  const [subscriptionStartMonth, setSubscriptionStartMonth] = useState<
    SchoolMonth | ""
  >("");
  const [subscriptionStartYear, setSubscriptionStartYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [subscriptionEndMonth, setSubscriptionEndMonth] = useState<
    SchoolMonth | ""
  >("");
  const [subscriptionEndYear, setSubscriptionEndYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [enrolledResult, setEnrolledResult] =
    useState<EnrolledStudentResponse | null>(null);

  const { data: formData, isLoading: isLoadingFormData } = useQuery({
    queryKey: ["enrollment-form-data"],
    queryFn: () => studentApi.enrollmentFormData(),
  });

  const mutation = useMutation({
    mutationFn: (data: EnrollFormData) =>
      studentApi.enroll({
        ...data,
        contacts: data.contacts as StudentContactInput[],
      }),
    onSuccess: (result) => {
      setEnrolledResult(result);
    },
    onError: (err: ApiError) => {
      if (err.errors) setErrors(err.errors);
    },
  });

  function resetForm() {
    setBranchId(activeBranch?.id ?? null);
    setStudentType(null);
    setFirstName("");
    setLastName("");
    setStudentNumber("");
    setGradeLevel("");
    setSection("");
    setBirthday("");
    setAllergies("");
    setNotes("");
    setContacts([emptyContact()]);
    setPermissionMeals(false);
    setPermissionDietary(false);
    setSignature("");
    setSubscriptionStartMonth("");
    setSubscriptionStartYear(new Date().getFullYear());
    setSubscriptionEndMonth("");
    setSubscriptionEndYear(new Date().getFullYear());
    setErrors({});
    setEnrolledResult(null);
  }

  function updateContact(
    index: number,
    field: keyof StudentContactInput,
    value: string,
  ) {
    setContacts((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c)),
    );
  }

  function addContact() {
    if (contacts.length < 3) {
      setContacts((prev) => [...prev, emptyContact()]);
    }
  }

  function removeContact(index: number) {
    if (index === 0) return;
    setContacts((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Validate that subscription students have a period selected
    if (studentType === "subscription") {
      if (!subscriptionStartMonth || !subscriptionEndMonth) {
        setErrors((prev) => ({
          ...prev,
          subscription_start_month: !subscriptionStartMonth
            ? ["Start month is required for subscription students"]
            : [],
          subscription_end_month: !subscriptionEndMonth
            ? ["End month is required for subscription students"]
            : [],
        }));
        return;
      }
    }

    const raw = {
      branch_id: branchId as number,
      student_number: studentNumber || undefined,
      first_name: firstName,
      last_name: lastName,
      grade_level: gradeLevel,
      section: section || undefined,
      birthday,
      student_type: studentType as "subscription" | "non_subscription",
      allergies: allergies || undefined,
      notes: notes || undefined,
      contacts,
      signature,
      permission_meals: permissionMeals,
      permission_dietary: permissionDietary,
      ...(studentType === "subscription" &&
      subscriptionStartMonth &&
      subscriptionEndMonth
        ? {
            subscription_start_month: subscriptionStartMonth as SchoolMonth,
            subscription_start_year: subscriptionStartYear,
            subscription_end_month: subscriptionEndMonth as SchoolMonth,
            subscription_end_year: subscriptionEndYear,
          }
        : {}),
    };

    const result = enrollSchema.safeParse(raw);
    if (!result.success) {
      const errorMap: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join(".");
        if (!errorMap[key]) errorMap[key] = [];
        errorMap[key].push(issue.message);
      }
      setErrors(errorMap);
      toast.error("Please fix the highlighted fields before continuing.");
      return;
    }

    setErrors({});
    mutation.mutate(result.data);
  }

  const today = new Date().toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // ---------------------------------------------------------------------------
  // Success state
  // ---------------------------------------------------------------------------

  if (enrolledResult) {
    const enrollColors = getCardAccentColors(enrolledResult.student_type);
    const dateParts = enrolledResult.enrollment_date.split("-");
    const enrolledFormatted =
      dateParts.length === 3
        ? `${dateParts[1]}/${dateParts[2]}/${dateParts[0]}`
        : null;
    const [syYear, syMonth] = enrolledResult.enrollment_date
      .split("-")
      .map(Number);
    const schoolYear =
      syMonth >= 6 ? `${syYear}–${syYear + 1}` : `${syYear - 1}–${syYear}`;

    return (
      <>
        {/* Print-only canteen ID card — hidden on screen, shown when window.print() fires */}
        <div
          data-qr-card
          className="enrollment-print-card"
          style={{
            display: "none",
            width: "53.98mm",
            height: "85.6mm",
            flexDirection: "column",
            border: `1.5px solid ${enrollColors.borderColor}`,
            borderRadius: "3mm",
            overflow: "hidden",
            backgroundColor: "white",
            fontFamily: "sans-serif",
            boxSizing: "border-box",
            position: "fixed",
            top: 0,
            left: 0,
          }}
        >
          {/* Header */}
          <div
            style={{
              backgroundColor: enrollColors.headerBg,
              padding: "2mm 3mm",
              flexShrink: 0,
              textAlign: "center",
            }}
          >
            <div
              style={{
                color: enrollColors.headerText,
                fontWeight: 800,
                fontSize: "8px",
                letterSpacing: "0.3px",
              }}
            >
              🍽 SUNBITES KITCHEN
            </div>
            <div
              style={{
                color: enrollColors.headerSubText,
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
            {/* No photo_url on EnrolledStudentResponse — always render the initial */}
            <div
              style={{
                width: "18mm",
                height: "18mm",
                borderRadius: "2mm",
                border: `1px solid ${enrollColors.accentColor}`,
                backgroundColor: enrollColors.avatarBg,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "8mm",
                fontWeight: 800,
                color: enrollColors.accentColor,
                flexShrink: 0,
              }}
            >
              {enrolledResult.full_name.charAt(0).toUpperCase()}
            </div>
            <p
              style={{
                fontWeight: 700,
                fontSize: "9px",
                textAlign: "center",
                margin: 0,
                color: "#111",
              }}
            >
              {enrolledResult.full_name}
            </p>
            <p style={{ color: "#555", fontSize: "7px", margin: 0 }}>
              🍽{" "}
              {enrolledResult.student_type === "subscription"
                ? "Subscription"
                : "Non-Subscription"}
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
                value={enrolledResult.qr_code}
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
              {enrolledResult.qr_code}
            </p>
          </div>

          {/* Footer */}
          <div
            style={{
              flexShrink: 0,
              backgroundColor: enrollColors.footerBg,
              borderTop: `1px solid ${enrollColors.footerBorder}`,
              padding: "1.5mm 3mm",
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: "5.5px", color: "#666", margin: 0 }}>
              Scan QR to view wallet balance • Valid S.Y. {schoolYear}
            </p>
          </div>
        </div>

        {/* On-screen success content — hidden during print */}
        <div className="no-print p-6 max-w-2xl mx-auto space-y-6">
          <div className="border border-green-300 bg-green-50 rounded-xl p-6 text-center space-y-4">
            <CheckCircle2
              className="mx-auto text-green-500"
              size={48}
              aria-hidden="true"
            />
            <h1 className="text-2xl font-bold text-green-800">
              Enrollment Successful!
            </h1>
            <p className="text-green-700 text-sm">
              The student has been enrolled and their QR code is ready.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Enrollment Details
            </h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Student Name</p>
                <p className="font-semibold">{enrolledResult.full_name}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Student Type</p>
                <p className="font-semibold">
                  {enrolledResult.student_type === "subscription"
                    ? "Subscription"
                    : "Non-Subscription"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Student Number</p>
                <p className="font-semibold font-mono">
                  {enrolledResult.student_number ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Enrollment Date</p>
                <p className="font-semibold">
                  {enrolledResult.enrollment_date}
                </p>
              </div>
              {enrolledResult.subscription_period && (
                <div>
                  <p className="text-muted-foreground text-xs">
                    Subscription Period
                  </p>
                  <p className="font-semibold">
                    {enrolledResult.subscription_period}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border-2 border-primary bg-card p-6 flex flex-col items-center gap-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
              Student QR Code
            </h2>
            <QRCode value={enrolledResult.qr_code} size={140} />
            <p className="text-xs text-muted-foreground font-mono">
              QR ID: {enrolledResult.qr_code}
            </p>
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => window.print()}
                aria-label="Print QR Code"
              >
                <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Print QR Code
              </Button>
            </div>
          </div>

          <Button type="button" className="w-full" onClick={resetForm}>
            <UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Enroll Another Student
          </Button>

          <style>{`
            .enrollment-print-card { display: none; }
            @media print {
              .no-print { display: none !important; }
              .enrollment-print-card { display: flex !important; }
              @page { size: 53.98mm 85.6mm portrait; margin: 0; }
            }
          `}</style>
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------------------
  // Form state
  // ---------------------------------------------------------------------------

  return (
    <div className="no-print p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <p className="text-xs text-muted-foreground">Enrollment</p>
        <h1 className="text-xl font-bold text-foreground">
          Student Enrollment Form
        </h1>
      </div>

      {isLoadingFormData ? (
        <div className="space-y-4">
          {[1, 2, 3].map((k) => (
            <Skeleton key={k} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <BranchSection
            isAdmin={isAdmin}
            branches={formData?.branches ?? []}
            branchId={branchId}
            onSelectBranch={setBranchId}
            activeBranchName={activeBranch?.name}
            error={errors.branch_id}
          />

          <EnrollmentTypeSection
            studentType={studentType}
            onSelectType={setStudentType}
            error={errors.student_type}
          />

          {studentType === "subscription" && (
            <SubscriptionPeriodSection
              startMonth={subscriptionStartMonth}
              onStartMonthChange={setSubscriptionStartMonth}
              startYear={subscriptionStartYear}
              onStartYearChange={setSubscriptionStartYear}
              endMonth={subscriptionEndMonth}
              onEndMonthChange={setSubscriptionEndMonth}
              endYear={subscriptionEndYear}
              onEndYearChange={setSubscriptionEndYear}
              startMonthError={errors.subscription_start_month}
              startYearError={errors.subscription_start_year}
              endMonthError={errors.subscription_end_month}
              endYearError={errors.subscription_end_year}
            />
          )}

          <StudentInfoSection
            firstName={firstName}
            onFirstNameChange={setFirstName}
            lastName={lastName}
            onLastNameChange={setLastName}
            studentNumber={studentNumber}
            onStudentNumberChange={setStudentNumber}
            gradeLevel={gradeLevel}
            onGradeLevelChange={setGradeLevel}
            gradeLevels={formData?.grade_levels ?? []}
            section={section}
            onSectionChange={setSection}
            birthday={birthday}
            onBirthdayChange={setBirthday}
            allergies={allergies}
            onAllergiesChange={setAllergies}
            notes={notes}
            onNotesChange={setNotes}
            errors={errors}
          />

          <ContactsSection
            contacts={contacts}
            onUpdateContact={updateContact}
            onAddContact={addContact}
            onRemoveContact={removeContact}
            errors={errors}
          />

          <PermissionsSection
            permissionMeals={permissionMeals}
            onPermissionMealsChange={setPermissionMeals}
            permissionDietary={permissionDietary}
            onPermissionDietaryChange={setPermissionDietary}
            signature={signature}
            onSignatureChange={setSignature}
            today={today}
            errors={errors}
          />

          {mutation.isError && !Object.keys(errors).length && (
            <p role="alert" className="text-sm text-destructive">
              {(mutation.error as ApiError)?.message ??
                "An error occurred. Please try again."}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Submitting…" : "Submit Enrollment"}
          </Button>
        </form>
      )}
    </div>
  );
}
