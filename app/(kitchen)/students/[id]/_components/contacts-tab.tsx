"use client";

import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Pencil, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { contactApi } from "@/lib/api/contacts";
import { studentKeys, studentQueries } from "@/lib/queries/students";

import { ContactFormModal } from "./contact-form-modal";
import { PortalStatusBadge } from "./portal-status-badge";

import type { ApiError } from "@/types/auth";
import type {
  CreateContactPayload,
  StudentContact,
  UpdateContactPayload,
} from "@/types/contact";

// ---------------------------------------------------------------------------
// Contacts tab
// ---------------------------------------------------------------------------

interface ContactsTabProps {
  studentId: number;
  canManageContacts: boolean;
  canResendActivation: boolean;
}

export function ContactsTab({
  studentId,
  canManageContacts,
  canResendActivation,
}: ContactsTabProps) {
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingContact, setEditingContact] = useState<StudentContact | null>(
    null,
  );
  const [deletingContactId, setDeletingContactId] = useState<number | null>(
    null,
  );
  const [mutationErrors, setMutationErrors] = useState<
    Record<string, string[]>
  >({});

  const { data: contacts, isLoading } = useQuery(
    studentQueries.contacts(studentId),
  );

  const createMutation = useMutation({
    mutationFn: (payload: CreateContactPayload) =>
      contactApi.create(studentId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.contacts(studentId),
      });
      setShowAddModal(false);
      setMutationErrors({});
      toast.success("Contact added.");
    },
    onError: (err: ApiError) => {
      if (err.errors) setMutationErrors(err.errors as Record<string, string[]>);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      contactId,
      payload,
    }: {
      contactId: number;
      payload: UpdateContactPayload;
    }) => contactApi.update(studentId, contactId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.contacts(studentId),
      });
      setEditingContact(null);
      setMutationErrors({});
      toast.success("Contact updated.");
    },
    onError: (err: ApiError) => {
      if (err.errors) setMutationErrors(err.errors as Record<string, string[]>);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (contactId: number) => contactApi.remove(studentId, contactId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: studentKeys.contacts(studentId),
      });
      setDeletingContactId(null);
      import("sonner").then(({ toast }) => toast.success("Contact removed."));
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to remove contact.");
    },
  });

  const resendMutation = useMutation({
    mutationFn: (contactId: number) =>
      contactApi.resendActivation(studentId, contactId),
    onSuccess: () => {
      toast.success("Activation email resent.");
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to resend activation email.");
    },
  });

  if (isLoading) {
    return (
      <div className="mt-4 space-y-3">
        {[1, 2].map((k) => (
          <Skeleton key={k} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      {canManageContacts && (contacts?.length ?? 0) < 3 && (
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setMutationErrors({});
              setShowAddModal(true);
            }}
          >
            <UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Add Contact
          </Button>
        </div>
      )}

      {!contacts?.length ? (
        <p className="text-sm text-muted-foreground">No contacts yet.</p>
      ) : (
        <div className="space-y-3">
          {contacts.map((contact) => (
            <div
              key={contact.id}
              className="rounded-lg border border-border bg-card p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-foreground">
                  {contact.full_name}
                </p>
                <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                  {contact.relationship}
                </span>
                {contact.is_primary && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/30">
                    Primary
                  </span>
                )}
                <PortalStatusBadge status={contact.portal_status} />
              </div>

              <div className="text-xs text-muted-foreground space-y-0.5">
                <p>{contact.phone}</p>
                {contact.email ? (
                  <p>{contact.email}</p>
                ) : (
                  <p className="italic">No email</p>
                )}
                <p>{contact.address}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {canManageContacts && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setMutationErrors({});
                        setEditingContact(contact);
                      }}
                      aria-label={`Edit ${contact.full_name}`}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/5"
                      onClick={() => setDeletingContactId(contact.id)}
                      aria-label={`Delete ${contact.full_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                      Delete
                    </Button>
                  </>
                )}

                {canResendActivation &&
                  contact.portal_status === "pending_activation" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => resendMutation.mutate(contact.id)}
                      disabled={resendMutation.isPending}
                      aria-label={`Resend activation email to ${contact.full_name}`}
                    >
                      <Mail className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                      Resend Activation
                    </Button>
                  )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Contact Modal */}
      <ContactFormModal
        open={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setMutationErrors({});
        }}
        onSubmit={(data) => {
          const payload: CreateContactPayload = {
            full_name: data.full_name,
            relationship: data.relationship,
            phone: data.phone,
            address: data.address,
            email: data.email || undefined,
            is_primary: data.is_primary,
          };
          createMutation.mutate(payload);
        }}
        isPending={createMutation.isPending}
        errors={mutationErrors}
        title="Add Contact"
      />

      {/* Edit Contact Modal */}
      {editingContact && (
        <ContactFormModal
          open={editingContact !== null}
          onClose={() => {
            setEditingContact(null);
            setMutationErrors({});
          }}
          onSubmit={(data) => {
            const payload: UpdateContactPayload = {
              full_name: data.full_name,
              relationship: data.relationship,
              phone: data.phone,
              address: data.address,
              email: data.email || undefined,
              is_primary: data.is_primary,
            };
            updateMutation.mutate({ contactId: editingContact.id, payload });
          }}
          isPending={updateMutation.isPending}
          errors={mutationErrors}
          initialValues={{
            full_name: editingContact.full_name,
            relationship: editingContact.relationship,
            phone: editingContact.phone,
            address: editingContact.address,
            email: editingContact.email ?? "",
            is_primary: editingContact.is_primary,
          }}
          title="Edit Contact"
        />
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deletingContactId !== null}
        onOpenChange={(o) => !o && setDeletingContactId(null)}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Remove Contact?</DialogTitle>
            <DialogDescription>
              This contact will be permanently removed from the student record.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingContactId(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deletingContactId !== null) {
                  deleteMutation.mutate(deletingContactId);
                }
              }}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Removing…" : "Remove Contact"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
