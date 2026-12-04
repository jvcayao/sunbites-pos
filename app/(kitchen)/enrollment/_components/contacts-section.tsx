"use client";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { SectionCard } from "@/components/shared/section-card";
import { FormField } from "./form-field";

import type { StudentContactInput } from "@/types/student";

// ---------------------------------------------------------------------------
// Parent / guardian contacts section
// ---------------------------------------------------------------------------

interface ContactsSectionProps {
  contacts: StudentContactInput[];
  onUpdateContact: (
    index: number,
    field: keyof StudentContactInput,
    value: string,
  ) => void;
  onAddContact: () => void;
  onRemoveContact: (index: number) => void;
  errors: Record<string, string[]>;
}

export function ContactsSection({
  contacts,
  onUpdateContact,
  onAddContact,
  onRemoveContact,
  errors,
}: ContactsSectionProps) {
  return (
    <SectionCard title="Parent / Guardian">
      <div className="space-y-6">
        {contacts.map((contact, index) => (
          <div
            key={index}
            className="rounded-lg border border-border p-4 space-y-4 relative"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {index === 0 ? "Primary Contact" : `Contact ${index + 1}`}
              </p>
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => onRemoveContact(index)}
                  aria-label={`Remove contact ${index + 1}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Full Name"
                htmlFor={`contact-${index}-full-name`}
                required
                error={
                  (errors as Record<string, string[]>)[
                    `contacts.${index}.full_name`
                  ]
                }
              >
                <Input
                  id={`contact-${index}-full-name`}
                  value={contact.full_name}
                  onChange={(e) =>
                    onUpdateContact(index, "full_name", e.target.value)
                  }
                />
              </FormField>

              <FormField
                label="Relationship"
                htmlFor={`contact-${index}-relationship`}
                required
                error={
                  (errors as Record<string, string[]>)[
                    `contacts.${index}.relationship`
                  ]
                }
              >
                <Select
                  value={contact.relationship}
                  onValueChange={(v) =>
                    onUpdateContact(index, "relationship", v ?? "")
                  }
                >
                  <SelectTrigger id={`contact-${index}-relationship`}>
                    <SelectValue placeholder="Select…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Mother">Mother</SelectItem>
                    <SelectItem value="Father">Father</SelectItem>
                    <SelectItem value="Guardian">Guardian</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label="Phone"
                htmlFor={`contact-${index}-phone`}
                required
                error={
                  (errors as Record<string, string[]>)[
                    `contacts.${index}.phone`
                  ]
                }
              >
                <Input
                  id={`contact-${index}-phone`}
                  type="tel"
                  value={contact.phone}
                  onChange={(e) =>
                    onUpdateContact(index, "phone", e.target.value)
                  }
                />
              </FormField>

              <FormField
                label="Email"
                htmlFor={`contact-${index}-email`}
                error={
                  (errors as Record<string, string[]>)[
                    `contacts.${index}.email`
                  ]
                }
              >
                <Input
                  id={`contact-${index}-email`}
                  type="email"
                  value={contact.email}
                  onChange={(e) =>
                    onUpdateContact(index, "email", e.target.value)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  If provided, a portal activation email will be sent to this
                  address.
                </p>
              </FormField>
            </div>

            <FormField
              label="Address"
              htmlFor={`contact-${index}-address`}
              required
              error={
                (errors as Record<string, string[]>)[
                  `contacts.${index}.address`
                ]
              }
            >
              <Textarea
                id={`contact-${index}-address`}
                rows={2}
                value={contact.address}
                onChange={(e) =>
                  onUpdateContact(index, "address", e.target.value)
                }
              />
            </FormField>
          </div>
        ))}

        {contacts.length < 3 && (
          <Button
            type="button"
            variant="outline"
            onClick={onAddContact}
            className="w-full"
          >
            + Add Another Contact
          </Button>
        )}
      </div>
    </SectionCard>
  );
}
