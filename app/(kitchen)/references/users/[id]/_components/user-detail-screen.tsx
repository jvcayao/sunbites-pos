"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RoleBadge } from "@/components/users/role-badge";
import { branchApi } from "@/lib/api/branches";
import { userApi } from "@/lib/api/users";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/store/auth";

import { BranchesTab } from "./branches-tab";
import { DeactivateUserDialog } from "./deactivate-user-dialog";
import { EditUserForm } from "./edit-user-form";
import { EmploymentTab } from "./employment-tab";
import { GovtIdsTab } from "./govt-ids-tab";
import { PersonalInfoTab } from "./personal-info-tab";

import type { ApiError } from "@/types/auth";
import type { StaffUser } from "@/types/user";

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const updateUserSchema = z.object({
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  middle_name: z.string().optional(),
  nickname: z.string().optional(),
  birthday: z.string().optional(),
  gender: z.enum(["male", "female", "other", ""]).optional(),
  civil_status: z
    .enum(["single", "married", "widowed", "separated", ""])
    .optional(),
  phone: z.string().optional(),
  emergency_contact_name: z.string().optional(),
  emergency_contact_phone: z.string().optional(),
  emergency_contact_relationship: z.string().optional(),
  address_line: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  zip_code: z.string().optional(),
  position: z.string().optional(),
  employment_type: z
    .enum(["full_time", "part_time", "contractual", ""])
    .optional(),
  date_hired: z.string().optional(),
  daily_rate: z.string().optional(),
  email: z.string().email("Enter a valid email address"),
  role: z.string().min(1, "Role is required"),
  branch_ids: z.array(z.number()).optional(),
  sss_number: z.string().optional(),
  pagibig_number: z.string().optional(),
  philhealth_number: z.string().optional(),
  tin_number: z.string().optional(),
});

export type EditFormData = z.infer<typeof updateUserSchema>;

function userToFormData(user: StaffUser): EditFormData {
  return {
    first_name: user.first_name,
    last_name: user.last_name,
    middle_name: user.middle_name ?? "",
    nickname: user.nickname ?? "",
    birthday: user.birthday ?? "",
    gender: (user.gender ?? "") as EditFormData["gender"],
    civil_status: (user.civil_status ?? "") as EditFormData["civil_status"],
    phone: user.phone ?? "",
    emergency_contact_name: user.emergency_contact_name ?? "",
    emergency_contact_phone: user.emergency_contact_phone ?? "",
    emergency_contact_relationship: user.emergency_contact_relationship ?? "",
    address_line: user.address_line ?? "",
    city: user.city ?? "",
    province: user.province ?? "",
    zip_code: user.zip_code ?? "",
    position: user.position ?? "",
    employment_type: (user.employment_type ??
      "") as EditFormData["employment_type"],
    date_hired: user.date_hired ?? "",
    daily_rate: user.daily_rate ?? "",
    email: user.email,
    role: user.roles[0] ?? "",
    branch_ids: user.branches.map((b) => b.id),
    sss_number: user.sss_number ?? "",
    pagibig_number: user.pagibig_number ?? "",
    philhealth_number: user.philhealth_number ?? "",
    tin_number: user.tin_number ?? "",
  };
}

// ---------------------------------------------------------------------------
// Shared sub-components
// ---------------------------------------------------------------------------

export function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 border-b border-border pb-2 text-xs font-extrabold uppercase tracking-wider text-primary">
      {children}
    </h2>
  );
}

export function FieldError({ error }: { error?: string[] }) {
  if (!error?.length) return null;
  return <p className="mt-1 text-xs text-destructive">{error[0]}</p>;
}

export function FormField({
  label,
  required,
  children,
  error,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  error?: string[];
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      <FieldError error={error} />
    </div>
  );
}

export function StatusDot({ isActive }: { isActive: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className={cn(
          "inline-block h-2 w-2 rounded-full",
          isActive ? "bg-green-500" : "bg-muted-foreground/40",
        )}
      />
      <span className={cn("text-sm", !isActive && "text-muted-foreground")}>
        {isActive ? "Active" : "Inactive"}
      </span>
    </span>
  );
}

export function InfoRow({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-foreground">
        {value || "—"}
      </p>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-6">
        <Skeleton className="h-16 w-16 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <Skeleton className="h-8 w-full" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function UserDetailScreen({ rawId }: { rawId: string }) {
  const viewer = useAuthStore((s) => s.user);
  const isAdmin = viewer?.roles.includes("admin") ?? false;

  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = Number(rawId);

  const [mode, setMode] = useState<"view" | "edit">("view");
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [editValues, setEditValues] = useState<Partial<EditFormData>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const {
    data: user,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["user", userId],
    queryFn: () => userApi.show(userId),
  });

  const { data: branches = [], isError: isBranchError } = useQuery({
    queryKey: ["branches"],
    queryFn: branchApi.list,
  });

  const updateMutation = useMutation({
    mutationFn: (data: Parameters<typeof userApi.update>[1]) =>
      userApi.update(userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", userId] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setMode("view");
    },
    onError: (err: ApiError) => {
      if (err.errors) setFieldErrors(err.errors);
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: () => userApi.deactivate(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", userId] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setDeactivateOpen(false);
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: () => userApi.reactivate(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", userId] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });

  const resetEmailMutation = useMutation({
    mutationFn: () => userApi.sendResetEmail(userId),
    onSuccess: () => setResetEmailSent(true),
  });

  function setField<K extends keyof EditFormData>(
    key: K,
    value: EditFormData[K],
  ) {
    setEditValues((prev) => ({ ...prev, [key]: value }));
  }

  function toggleBranch(branchId: number, checked: boolean) {
    setEditValues((prev) => {
      const ids = prev.branch_ids ?? [];
      return {
        ...prev,
        branch_ids: checked
          ? [...ids, branchId]
          : ids.filter((id) => id !== branchId),
      };
    });
  }

  function enterEditMode() {
    if (user) setEditValues(userToFormData(user));
    setFieldErrors({});
    setMode("edit");
  }

  function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = {
      ...editValues,
      first_name: editValues.first_name ?? "",
      last_name: editValues.last_name ?? "",
      email: editValues.email ?? "",
      role: editValues.role ?? "",
    };
    const result = updateUserSchema.safeParse(normalized);
    if (!result.success) {
      setFieldErrors(
        result.error.flatten().fieldErrors as Record<string, string[]>,
      );
      return;
    }
    setFieldErrors({});

    const payload = { ...result.data };
    if (!payload.gender) delete payload.gender;
    if (!payload.civil_status) delete payload.civil_status;
    if (!payload.employment_type) delete payload.employment_type;

    updateMutation.mutate(payload as Parameters<typeof userApi.update>[1]);
  }

  if (isNaN(userId)) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-border bg-card px-6 py-10 text-center">
          <p className="text-sm text-destructive">Invalid user ID.</p>
        </div>
      </div>
    );
  }

  if (isLoading)
    return (
      <div className="p-6">
        <DetailSkeleton />
      </div>
    );

  if (isError || !user) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-border bg-card px-6 py-10 text-center">
          <p className="text-sm text-destructive">
            Failed to load user. Please try again.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => router.push("/references/users")}
          >
            Back to Users
          </Button>
        </div>
      </div>
    );
  }

  const role = user.roles[0] ?? "cashier";

  // ---- Edit mode ----
  if (mode === "edit") {
    return (
      <EditUserForm
        user={user}
        isAdmin={isAdmin}
        editValues={editValues}
        fieldErrors={fieldErrors}
        branches={branches}
        isBranchError={isBranchError}
        onFieldChange={setField}
        onToggleBranch={toggleBranch}
        onSubmit={handleEditSubmit}
        onCancel={() => setMode("view")}
        isSaving={updateMutation.isPending}
        isSubmitError={updateMutation.isError}
        submitErrorMessage={(updateMutation.error as ApiError)?.message}
        FormField={FormField}
        SectionHeading={SectionHeading}
      />
    );
  }

  // ---- View mode ----
  return (
    <div className="p-6 space-y-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/references/users")}
        >
          ← Back to Users
        </Button>
      </div>

      {/* Header card */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-2xl font-bold text-primary">
            {user.first_name.charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-foreground">
              {user.full_name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <RoleBadge role={role} />
              <StatusDot isActive={user.is_active} />
            </div>
            {user.position && (
              <p className="text-sm text-muted-foreground">{user.position}</p>
            )}
            <p className="text-sm text-muted-foreground">{user.email}</p>
            {user.phone && (
              <p className="text-sm text-muted-foreground">{user.phone}</p>
            )}
            {user.date_hired && (
              <p className="text-xs text-muted-foreground">
                Hired {user.date_hired}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && <Button onClick={enterEditMode}>Edit</Button>}

          {isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="More actions"
                  />
                }
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setResetEmailSent(false);
                    resetEmailMutation.mutate();
                  }}
                  disabled={resetEmailMutation.isPending}
                >
                  {resetEmailSent ? "Reset email sent!" : "Send Reset Email"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {user.is_active ? (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => setDeactivateOpen(true)}
                  >
                    Deactivate
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => reactivateMutation.mutate()}
                    disabled={reactivateMutation.isPending}
                  >
                    {reactivateMutation.isPending
                      ? "Reactivating…"
                      : "Reactivate"}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Deactivate confirm dialog */}
      <DeactivateUserDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        userFullName={user.full_name}
        onConfirm={() => deactivateMutation.mutate()}
        isPending={deactivateMutation.isPending}
      />

      {/* Tabs */}
      <Tabs defaultValue="personal" className="flex-col">
        <TabsList className="w-full justify-start h-auto">
          <TabsTrigger value="personal">Personal Info</TabsTrigger>
          <TabsTrigger value="employment">Employment</TabsTrigger>
          <TabsTrigger value="govids">Gov&apos;t IDs</TabsTrigger>
          <TabsTrigger value="branches">Branches</TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          <PersonalInfoTab user={user} />
        </TabsContent>

        <TabsContent value="employment">
          <EmploymentTab user={user} />
        </TabsContent>

        <TabsContent value="govids">
          <GovtIdsTab user={user} />
        </TabsContent>

        <TabsContent value="branches">
          <BranchesTab user={user} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
