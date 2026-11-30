"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { feedbackApi } from "@/lib/api/feedback";
import { cn } from "@/lib/utils";

import { FeedbackDetailSheet } from "./feedback-detail-sheet";
import { FeedbackSkeleton } from "./feedback-skeleton";

import type { ApiError } from "@/types/auth";
import type { Feedback, FeedbackCategory } from "@/types/feedback";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const CATEGORY_CONFIG: Record<
  FeedbackCategory,
  { label: string; className: string }
> = {
  FoodQuality: {
    label: "Food Quality",
    className: "bg-orange-100 text-orange-700 border-orange-300",
  },
  Service: {
    label: "Service",
    className: "bg-blue-100 text-blue-700 border-blue-300",
  },
  PortionSize: {
    label: "Portion Size",
    className: "bg-amber-100 text-amber-700 border-amber-300",
  },
  Cleanliness: {
    label: "Cleanliness",
    className: "bg-green-100 text-green-700 border-green-300",
  },
  General: {
    label: "General",
    className: "bg-muted text-muted-foreground border-border",
  },
};

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

export function CategoryBadge({ category }: { category: FeedbackCategory }) {
  const config = CATEGORY_CONFIG[category] ?? CATEGORY_CONFIG.General;
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border",
        config.className,
      )}
    >
      {config.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function FeedbackScreen() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(
    null,
  );
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 300);
  }, []);

  const queryKey = [
    "feedback",
    { search: debouncedSearch, is_read: unreadOnly ? false : undefined, page },
  ];

  const { data, isLoading, isError } = useQuery({
    queryKey,
    queryFn: () =>
      feedbackApi.list({
        search: debouncedSearch || undefined,
        is_read: unreadOnly ? false : undefined,
        page,
      }),
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, reply }: { id: number; reply: string }) =>
      feedbackApi.reply(id, reply),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback"] });
      toast.success("Reply sent.");
      setSelectedFeedback(null);
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to send reply.");
    },
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => feedbackApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback"] });
      toast.success("Marked as read.");
      setSelectedFeedback((prev) => (prev ? { ...prev, is_read: true } : null));
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to mark as read.");
    },
  });

  const meta = data?.meta;

  return (
    <div className="p-6 space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          placeholder="Search feedback…"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="sm:max-w-xs"
          aria-label="Search feedback"
        />
        <div className="flex items-center gap-2">
          <Switch
            id="unread-only"
            checked={unreadOnly}
            onCheckedChange={(checked) => {
              setUnreadOnly(checked);
              setPage(1);
            }}
          />
          <Label htmlFor="unread-only" className="cursor-pointer text-sm">
            Unread only
          </Label>
        </div>
      </div>

      {/* List */}
      {isError ? (
        <div className="rounded-lg border border-border bg-card px-4 py-8 text-center text-sm text-destructive">
          Failed to load feedback. Please try again.
        </div>
      ) : isLoading ? (
        <FeedbackSkeleton />
      ) : !data?.data?.length ? (
        <div className="rounded-lg border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          No feedback found.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {data.data.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn(
                "w-full text-left rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/30 border-l-4 border-l-destructive",
                !item.is_read && "bg-primary/5",
              )}
              onClick={() => setSelectedFeedback(item)}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                  <MessageSquare
                    className="h-4 w-4 text-destructive"
                    aria-hidden="true"
                  />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={item.category} />
                    {!item.is_read && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/30">
                        Unread
                      </span>
                    )}
                    {item.admin_reply && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/30">
                        Replied
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {item.message}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.student
                      ? `${item.student.full_name} (${item.student.student_number})`
                      : "Anonymous"}
                    {" · "}
                    {new Date(item.created_at).toLocaleDateString("en-PH", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {meta.from ?? 0}–{meta.to ?? 0} of {meta.total}
          </span>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="flex items-center px-2 font-medium text-foreground">
              {page} / {meta.last_page}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              disabled={page === meta.last_page}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Detail Sheet */}
      <FeedbackDetailSheet
        feedback={selectedFeedback}
        onClose={() => setSelectedFeedback(null)}
        onReply={(id, reply) => replyMutation.mutate({ id, reply })}
        onMarkRead={(id) => markReadMutation.mutate(id)}
        isReplying={replyMutation.isPending}
        isMarkingRead={markReadMutation.isPending}
      />
    </div>
  );
}
