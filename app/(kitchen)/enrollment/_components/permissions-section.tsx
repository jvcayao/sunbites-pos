"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import { SectionCard } from "@/components/shared/section-card";
import { FieldError } from "./field-error";
import { FormField } from "./form-field";

// ---------------------------------------------------------------------------
// Permissions & acknowledgement section
// ---------------------------------------------------------------------------

interface PermissionsSectionProps {
  permissionMeals: boolean;
  onPermissionMealsChange: (checked: boolean) => void;
  permissionDietary: boolean;
  onPermissionDietaryChange: (checked: boolean) => void;
  signature: string;
  onSignatureChange: (value: string) => void;
  today: string;
  errors: Record<string, string[]>;
}

export function PermissionsSection({
  permissionMeals,
  onPermissionMealsChange,
  permissionDietary,
  onPermissionDietaryChange,
  signature,
  onSignatureChange,
  today,
  errors,
}: PermissionsSectionProps) {
  return (
    <SectionCard title="Permissions & Acknowledgement">
      <div className="space-y-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <Checkbox
            id="permission-meals"
            checked={permissionMeals}
            onCheckedChange={(checked) =>
              onPermissionMealsChange(checked === true)
            }
            aria-invalid={!!errors.permission_meals?.length}
          />
          <span className="text-sm text-foreground">
            <span className="font-medium">I agree</span> — The monthly
            subscription fee based on the school days will remain payable in
            full regardless of student absences, late arrivals, and in the event
            of class suspensions, weather-related announcements, or other
            circumstances beyond the control of Sunbites Kitchen.
          </span>
        </label>
        <FieldError error={errors.permission_meals} />

        <label className="flex items-start gap-3 cursor-pointer">
          <Checkbox
            id="permission-dietary"
            checked={permissionDietary}
            onCheckedChange={(checked) =>
              onPermissionDietaryChange(checked === true)
            }
            aria-invalid={!!errors.permission_dietary?.length}
          />
          <span className="text-sm text-foreground">
            <span className="font-medium">I agree</span> — Sunbites Kitchen will
            continue to make every reasonable effort to provide nutritious and
            quality meals throughout the subscription period. By checking this
            box and submitting this registration form, I confirm that I have
            read, understood, and agree to the terms of the Monthly Meal
            Subscription Program.
          </span>
        </label>
        <FieldError error={errors.permission_dietary} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
          <FormField
            label="Put your full name as your signature"
            htmlFor="digital-signature"
            required
            error={errors.signature}
          >
            <Input
              id="digital-signature"
              value={signature}
              onChange={(e) => onSignatureChange(e.target.value)}
              placeholder="Type your full name as signature"
              aria-invalid={!!errors.signature?.length}
              className={cn(errors.signature?.length && "border-destructive")}
            />
          </FormField>

          <div className="space-y-1.5">
            <Label>Date</Label>
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              {today}
            </div>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
