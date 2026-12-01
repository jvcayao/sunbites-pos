import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { DetailField } from "./pre-registration-detail-screen";

import type { PreRegistrationDetail } from "@/types/pre-registration";

const GRADE_LEVELS = [
  "Nursery",
  "Kinder 1",
  "Kinder 2",
  "Grade 1",
  "Grade 2",
  "Grade 3",
  "Grade 4",
  "Grade 5",
  "Grade 6",
  "Grade 7",
  "Grade 8",
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "Grade 12",
];

interface StudentDetailsSectionProps {
  firstName: string;
  lastName: string;
  gradeLevel: string;
  section: string | null;
  birthday: string;
  enrollmentType: PreRegistrationDetail["enrollment_type"];
  allergies: string | null;
  notes: string | null;
  isEditable: boolean;
  onFirstNameChange: (value: string) => void;
  onLastNameChange: (value: string) => void;
  onGradeLevelChange: (value: string) => void;
  onSectionChange: (value: string | null) => void;
  onBirthdayChange: (value: string) => void;
  onAllergiesChange: (value: string | null) => void;
  onNotesChange: (value: string | null) => void;
}

export function StudentDetailsSection({
  firstName,
  lastName,
  gradeLevel,
  section,
  birthday,
  enrollmentType,
  allergies,
  notes,
  isEditable,
  onFirstNameChange,
  onLastNameChange,
  onGradeLevelChange,
  onSectionChange,
  onBirthdayChange,
  onAllergiesChange,
  onNotesChange,
}: StudentDetailsSectionProps) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h3 className="mb-4 text-sm font-semibold text-foreground">
        Student Details
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <DetailField label="First Name">
          <Input
            value={firstName}
            onChange={(e) => onFirstNameChange(e.target.value)}
            disabled={!isEditable}
            className="h-9"
          />
        </DetailField>
        <DetailField label="Last Name">
          <Input
            value={lastName}
            onChange={(e) => onLastNameChange(e.target.value)}
            disabled={!isEditable}
            className="h-9"
          />
        </DetailField>
        <DetailField label="Grade Level">
          <Select
            value={gradeLevel}
            onValueChange={(v) => v && onGradeLevelChange(v)}
            disabled={!isEditable}
          >
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select grade" />
            </SelectTrigger>
            <SelectContent>
              {GRADE_LEVELS.map((g) => (
                <SelectItem key={g} value={g}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DetailField>
        <DetailField label="Section">
          <Input
            value={section ?? ""}
            onChange={(e) => onSectionChange(e.target.value || null)}
            disabled={!isEditable}
            placeholder="Optional"
            className="h-9"
          />
        </DetailField>
        <DetailField label="Birthday">
          <Input
            type="date"
            value={birthday}
            onChange={(e) => onBirthdayChange(e.target.value)}
            disabled={!isEditable}
            className="h-9"
          />
        </DetailField>
        <DetailField label="Enrollment Type">
          <Input
            value={
              enrollmentType === "subscription"
                ? "Subscription"
                : "Non-Subscription"
            }
            disabled
            className="h-9"
          />
        </DetailField>
        <DetailField label="Allergies">
          <Input
            value={allergies ?? ""}
            onChange={(e) => onAllergiesChange(e.target.value || null)}
            disabled={!isEditable}
            placeholder="None"
            className="h-9"
          />
        </DetailField>
      </div>
      <div className="mt-4">
        <DetailField label="Notes">
          <Textarea
            value={notes ?? ""}
            onChange={(e) => onNotesChange(e.target.value || null)}
            disabled={!isEditable}
            placeholder="Additional notes…"
            rows={3}
            className="resize-none"
          />
        </DetailField>
      </div>
    </section>
  );
}
