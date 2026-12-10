import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { CATEGORY_CONFIG, CategoryBadge } from "./category-badge";

import type { Feedback } from "@/types/feedback";

/** Kept in sync with the `reply` validation rules on the API. */
const REPLY_MIN_LENGTH = 5;
const REPLY_MAX_LENGTH = 2000;

interface FeedbackDetailSheetProps {
  feedback: Feedback | null;
  onClose: () => void;
  onReply: (id: number, reply: string) => void;
  onMarkRead: (id: number) => void;
  isReplying: boolean;
  isMarkingRead: boolean;
}

export function FeedbackDetailSheet({
  feedback,
  onClose,
  onReply,
  onMarkRead,
  isReplying,
  isMarkingRead,
}: FeedbackDetailSheetProps) {
  // Keyed by feedback id so the draft survives an in-place prop update (e.g.
  // marking read) but resets when a different feedback item is shown —
  // without an effect writing state on open, which the project forbids.
  const [draft, setDraft] = useState<{
    id: number;
    reply: string;
    error: string;
  } | null>(null);

  const current = feedback && draft?.id === feedback.id ? draft : null;
  const reply = current?.reply ?? feedback?.admin_reply ?? "";
  const replyError = current?.error ?? "";

  function updateDraft(patch: Partial<{ reply: string; error: string }>) {
    if (!feedback) return;
    setDraft({ id: feedback.id, reply, error: replyError, ...patch });
  }

  function handleClose() {
    setDraft(null);
    onClose();
  }

  /** Mirrors the API rules on `reply`: required, min 5, max 2000. */
  function validateReply(value: string): string {
    if (!value) return "Reply cannot be empty.";
    if (value.length < REPLY_MIN_LENGTH) {
      return `Reply must be at least ${REPLY_MIN_LENGTH} characters.`;
    }
    if (value.length > REPLY_MAX_LENGTH) {
      return `Reply must not exceed ${REPLY_MAX_LENGTH} characters.`;
    }
    return "";
  }

  function handleSubmitReply(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = reply.trim();
    const error = validateReply(trimmed);
    updateDraft({ error });
    if (error) return;
    if (feedback) onReply(feedback.id, trimmed);
  }

  return (
    <Sheet open={feedback !== null} onOpenChange={(o) => !o && handleClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        {feedback && (
          <div className="px-2 pb-6">
            <SheetHeader>
              <div className="flex items-center gap-2 flex-wrap">
                <CategoryBadge category={feedback.category} />
                {!feedback.is_read && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/30">
                    Unread
                  </span>
                )}
              </div>
              <SheetTitle className="text-left mt-2">
                {
                  (
                    CATEGORY_CONFIG[feedback.category] ??
                    CATEGORY_CONFIG.General
                  ).label
                }{" "}
                Feedback
              </SheetTitle>
              <SheetDescription className="text-left">
                {feedback.student
                  ? `From: ${feedback.student.full_name} (${feedback.student.student_number})`
                  : "Anonymous submission"}
                {" · "}
                {new Date(feedback.created_at).toLocaleDateString("en-PH", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-6">
              {/* Message */}
              <div className="rounded-lg border border-border bg-muted/30 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Message
                </p>
                <p className="text-sm text-foreground leading-relaxed">
                  {feedback.message}
                </p>
              </div>

              {/* Existing reply */}
              {feedback.admin_reply && (
                <div className="rounded-lg border border-border bg-primary/5 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">
                    Admin Reply
                    {feedback.replied_at && (
                      <span className="ml-2 normal-case font-normal text-muted-foreground">
                        ·{" "}
                        {new Date(feedback.replied_at).toLocaleDateString(
                          "en-PH",
                        )}
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-foreground leading-relaxed">
                    {feedback.admin_reply}
                  </p>
                </div>
              )}

              {/* Mark as Read */}
              {!feedback.is_read && (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onMarkRead(feedback.id)}
                    disabled={isMarkingRead}
                  >
                    {isMarkingRead ? "Marking…" : "Mark as Read"}
                  </Button>
                </div>
              )}

              {/* Reply form */}
              <form
                onSubmit={handleSubmitReply}
                noValidate
                className="space-y-3"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="feedback-reply">
                    {feedback.admin_reply ? "Update Reply" : "Write a Reply"}
                  </Label>
                  <Textarea
                    id="feedback-reply"
                    rows={4}
                    value={reply}
                    onChange={(e) => updateDraft({ reply: e.target.value })}
                    placeholder="Write your response to this feedback…"
                    aria-invalid={!!replyError}
                    className={cn(replyError && "border-destructive")}
                  />
                  {replyError && (
                    <p role="alert" className="text-xs text-destructive">
                      {replyError}
                    </p>
                  )}
                </div>
                <div className="flex justify-center">
                  <Button type="submit" disabled={isReplying}>
                    {isReplying ? "Sending…" : "Send Reply"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
