"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { SectionCard } from "@/components/shared/section-card";
import { FormField } from "./form-field";

// ---------------------------------------------------------------------------
// Student information section
// ---------------------------------------------------------------------------

interface StudentInfoSectionProps {
  firstName: string;
  onFirstNameChange: (value: string) => void;
  lastName: string;
  onLastNameChange: (value: string) => void;
  studentNumber: string;
  onStudentNumberChange: (value: string) => void;
  gradeLevel: string;
  onGradeLevelChange: (value: string) => void;
  gradeLevels: string[];
  section: string;
  onSectionChange: (value: string) => void;
  birthday: string;
  onBirthdayChange: (value: string) => void;
  allergies: string;
  onAllergiesChange: (value: string) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  errors: Record<string, string[]>;
}

export function StudentInfoSection({
  firstName,
  onFirstNameChange,
  lastName,
  onLastNameChange,
  studentNumber,
  onStudentNumberChange,
  gradeLevel,
  onGradeLevelChange,
  gradeLevels,
  section,
  onSectionChange,
  birthday,
  onBirthdayChange,
  allergies,
  onAllergiesChange,
  notes,
  onNotesChange,
  errors,
}: StudentInfoSectionProps) {
  return (
    <SectionCard title="Student Information">
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
        Photo can be added after enrollment via student profile.
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="First Name"
          htmlFor="first-name"
          required
          error={errors.first_name}
        >
          <Input
            id="first-name"
            value={firstName}
            onChange={(e) => onFirstNameChange(e.target.value)}
            aria-invalid={!!errors.first_name?.length}
            aria-describedby={
              errors.first_name?.length ? "first-name-error" : undefined
            }
            className={cn(errors.first_name?.length && "border-destructive")}
          />
        </FormField>

        <FormField
          label="Last Name"
          htmlFor="last-name"
          required
          error={errors.last_name}
        >
          <Input
            id="last-name"
            value={lastName}
            onChange={(e) => onLastNameChange(e.target.value)}
            aria-invalid={!!errors.last_name?.length}
            className={cn(errors.last_name?.length && "border-destructive")}
          />
        </FormField>

        <FormField
          label="Student No. (optional)"
          htmlFor="student-number"
          error={errors.student_number}
        >
          <Input
            id="student-number"
            value={studentNumber}
            onChange={(e) => onStudentNumberChange(e.target.value)}
            aria-invalid={!!errors.student_number?.length}
            className={cn(
              errors.student_number?.length && "border-destructive",
            )}
          />
        </FormField>

        <FormField
          label="Grade Level"
          htmlFor="grade-level"
          required
          error={errors.grade_level}
        >
          <Select
            value={gradeLevel}
            onValueChange={(v) => onGradeLevelChange(v ?? "")}
          >
            <SelectTrigger
              id="grade-level"
              aria-invalid={!!errors.grade_level?.length}
              className={cn(errors.grade_level?.length && "border-destructive")}
            >
              <SelectValue placeholder="Select grade…" />
            </SelectTrigger>
            <SelectContent>
              {gradeLevels.map((gl) => (
                <SelectItem key={gl} value={gl}>
                  {gl}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField label="Section" htmlFor="section" error={errors.section}>
          <Input
            id="section"
            value={section}
            onChange={(e) => onSectionChange(e.target.value)}
            placeholder="e.g. Section Mabini"
          />
        </FormField>

        <FormField
          label="Birthday"
          htmlFor="birthday"
          required
          error={errors.birthday}
        >
          <Input
            id="birthday"
            type="date"
            value={birthday}
            onChange={(e) => onBirthdayChange(e.target.value)}
            aria-invalid={!!errors.birthday?.length}
            className={cn(errors.birthday?.length && "border-destructive")}
          />
        </FormField>
      </div>

      <FormField label="Allergies" htmlFor="allergies" error={errors.allergies}>
        <Textarea
          id="allergies"
          rows={2}
          value={allergies}
          onChange={(e) => onAllergiesChange(e.target.value)}
          placeholder="List any food allergies or dietary restrictions…"
        />
      </FormField>

      <FormField label="Notes" htmlFor="notes" error={errors.notes}>
        <Textarea
          id="notes"
          rows={2}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Additional notes for school staff…"
        />
      </FormField>
    </SectionCard>
  );
}
