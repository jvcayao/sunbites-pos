"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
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

import type { Student, UpdateStudentPayload } from "@/types/student";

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
];

// ---------------------------------------------------------------------------
// EditProfileForm
// ---------------------------------------------------------------------------

interface EditProfileFormProps {
  student: Student;
  onSubmit: (payload: UpdateStudentPayload) => void;
  onCancel: () => void;
  isPending: boolean;
  errors: Record<string, string[]>;
}

export function EditProfileForm({
  student,
  onSubmit,
  onCancel,
  isPending,
  errors,
}: EditProfileFormProps) {
  const [firstName, setFirstName] = useState(student.first_name);
  const [lastName, setLastName] = useState(student.last_name);
  const [studentNumber, setStudentNumber] = useState(
    student.student_number ?? "",
  );
  const [gradeLevel, setGradeLevel] = useState(student.grade_level);
  const [section, setSection] = useState(student.section ?? "");
  const [birthday, setBirthday] = useState(student.birthday ?? "");
  const [allergies, setAllergies] = useState(student.allergies ?? "");
  const [notes, setNotes] = useState(student.notes ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit({
      first_name: firstName,
      last_name: lastName,
      student_number: studentNumber || null,
      grade_level: gradeLevel,
      section: section || undefined,
      birthday,
      allergies: allergies || undefined,
      notes: notes || undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="edit-first-name">First Name</Label>
          <Input
            id="edit-first-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
          />
          {errors.first_name && (
            <p className="text-xs text-destructive">{errors.first_name[0]}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-last-name">Last Name</Label>
          <Input
            id="edit-last-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            required
          />
          {errors.last_name && (
            <p className="text-xs text-destructive">{errors.last_name[0]}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-student-number">
            Student No.{" "}
            <span className="text-muted-foreground font-normal">
              (optional)
            </span>
          </Label>
          <Input
            id="edit-student-number"
            value={studentNumber}
            onChange={(e) => setStudentNumber(e.target.value)}
            placeholder="e.g. 2025-001"
          />
          {errors.student_number && (
            <p className="text-xs text-destructive">
              {errors.student_number[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-grade-level">Grade Level</Label>
          <Select
            value={gradeLevel}
            onValueChange={(v) => {
              if (v) setGradeLevel(v);
            }}
          >
            <SelectTrigger id="edit-grade-level">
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
          {errors.grade_level && (
            <p className="text-xs text-destructive">{errors.grade_level[0]}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-section">Section</Label>
          <Input
            id="edit-section"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            placeholder="e.g. Section Mabini"
          />
          {errors.section && (
            <p className="text-xs text-destructive">{errors.section[0]}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-birthday">Birthday</Label>
          <Input
            id="edit-birthday"
            type="date"
            value={birthday}
            onChange={(e) => setBirthday(e.target.value)}
          />
          {errors.birthday && (
            <p className="text-xs text-destructive">{errors.birthday[0]}</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="edit-allergies">Allergies</Label>
        <Textarea
          id="edit-allergies"
          value={allergies}
          onChange={(e) => setAllergies(e.target.value)}
          placeholder="Any food allergies or dietary restrictions…"
          rows={2}
        />
        {errors.allergies && (
          <p className="text-xs text-destructive">{errors.allergies[0]}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="edit-notes">Notes</Label>
        <Textarea
          id="edit-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any additional notes…"
          rows={2}
        />
        {errors.notes && (
          <p className="text-xs text-destructive">{errors.notes[0]}</p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
