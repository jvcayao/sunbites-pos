"use client";

import { useState } from "react";

import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Contact validation schema
// ---------------------------------------------------------------------------

const PH_PHONE_RE = /^(\+639|09)\d{9}$/;

const contactFormSchema = z.object({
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
  is_primary: z.boolean().optional(),
});

type ContactFormData = z.infer<typeof contactFormSchema>;

// ---------------------------------------------------------------------------
// ContactFormModal
// ---------------------------------------------------------------------------

interface ContactFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: ContactFormData) => void;
  isPending: boolean;
  errors: Record<string, string[]>;
  initialValues?: Partial<ContactFormData>;
  title: string;
}

export function ContactFormModal({
  open,
  onClose,
  onSubmit,
  isPending,
  errors,
  initialValues,
  title,
}: ContactFormModalProps) {
  const [fullName, setFullName] = useState(initialValues?.full_name ?? "");
  const [relationship, setRelationship] = useState(
    initialValues?.relationship ?? "",
  );
  const [phone, setPhone] = useState(initialValues?.phone ?? "");
  const [address, setAddress] = useState(initialValues?.address ?? "");
  const [email, setEmail] = useState(initialValues?.email ?? "");
  const [isPrimary, setIsPrimary] = useState(
    initialValues?.is_primary ?? false,
  );
  const [localErrors, setLocalErrors] = useState<Record<string, string[]>>({});

  const allErrors = { ...localErrors, ...errors };

  function handleClose() {
    setLocalErrors({});
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = {
      full_name: fullName,
      relationship,
      phone,
      address,
      email: email || "",
      is_primary: isPrimary,
    };
    const result = contactFormSchema.safeParse(raw);
    if (!result.success) {
      setLocalErrors(
        result.error.flatten().fieldErrors as Record<string, string[]>,
      );
      return;
    }
    setLocalErrors({});
    onSubmit(result.data);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cf-full-name">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cf-full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-invalid={!!allErrors.full_name?.length}
                className={cn(
                  allErrors.full_name?.length && "border-destructive",
                )}
              />
              {allErrors.full_name?.[0] && (
                <p role="alert" className="text-xs text-destructive">
                  {allErrors.full_name[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cf-relationship">
                Relationship <span className="text-destructive">*</span>
              </Label>
              <Select
                value={relationship}
                onValueChange={(v) => setRelationship(v ?? "")}
              >
                <SelectTrigger
                  id="cf-relationship"
                  aria-invalid={!!allErrors.relationship?.length}
                  className={cn(
                    allErrors.relationship?.length && "border-destructive",
                  )}
                >
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Mother">Mother</SelectItem>
                  <SelectItem value="Father">Father</SelectItem>
                  <SelectItem value="Guardian">Guardian</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
              {allErrors.relationship?.[0] && (
                <p role="alert" className="text-xs text-destructive">
                  {allErrors.relationship[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cf-phone">
                Phone <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cf-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09171234567"
                aria-invalid={!!allErrors.phone?.length}
                className={cn(allErrors.phone?.length && "border-destructive")}
              />
              {allErrors.phone?.[0] && (
                <p role="alert" className="text-xs text-destructive">
                  {allErrors.phone[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cf-email">Email</Label>
              <Input
                id="cf-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="optional"
                aria-invalid={!!allErrors.email?.length}
                className={cn(allErrors.email?.length && "border-destructive")}
              />
              {allErrors.email?.[0] && (
                <p role="alert" className="text-xs text-destructive">
                  {allErrors.email[0]}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cf-address">
              Address <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="cf-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              aria-invalid={!!allErrors.address?.length}
              className={cn(allErrors.address?.length && "border-destructive")}
            />
            {allErrors.address?.[0] && (
              <p role="alert" className="text-xs text-destructive">
                {allErrors.address[0]}
              </p>
            )}
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              id="cf-is-primary"
              checked={isPrimary}
              onCheckedChange={(checked) => setIsPrimary(checked === true)}
            />
            <span className="text-sm text-foreground">
              Set as primary contact
            </span>
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save Contact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
