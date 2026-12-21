"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { posMenuItemApi } from "@/lib/api/pos-menu-items";
import { inventoryQueries } from "@/lib/queries/inventory";
import { menuKeys, menuQueries } from "@/lib/queries/menu";
import { menuItemSchema, type MenuItemForm } from "@/lib/validation/menu";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { AddMenuItemForm } from "@/components/pos/add-menu-item-form";
import { DeleteMenuItemDialog } from "@/components/pos/delete-menu-item-dialog";
import { EditMenuItemDialog } from "@/components/pos/edit-menu-item-dialog";
import { Input } from "@/components/ui/input";
import { MenuItemCard } from "@/components/pos/menu-item-card";

import type { ApiError } from "@/types/auth";
import type {
  MenuCategory,
  PosMenuItem,
  UpdateMenuItemPayload,
} from "@/types/pos-menu-item";

const CATEGORIES: MenuCategory[] = ["meal", "snack", "drink", "extra"];

type CategoryFilter = "all" | MenuCategory;

const FILTER_CATEGORIES: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "meal", label: "Meal" },
  { value: "snack", label: "Snack" },
  { value: "drink", label: "Drink" },
  { value: "extra", label: "Extra" },
];

const CATEGORY_BADGE_STYLES: Record<MenuCategory, string> = {
  meal: "bg-primary/10 text-primary",
  snack: "bg-amber-50 text-amber-700",
  drink: "bg-blue-50 text-blue-700",
  extra: "bg-muted text-muted-foreground",
};

export function CategoryBadge({ category }: { category: MenuCategory }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize",
        CATEGORY_BADGE_STYLES[category],
      )}
    >
      {category}
    </span>
  );
}

// ---------------------------------------------------------------------------
// MenuMgmtTab
// ---------------------------------------------------------------------------

export function MenuMgmtTab() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Partial<MenuItemForm>>({
    name: "",
    price: "",
  });
  const [formErrors, setFormErrors] = useState<
    Partial<Record<string, string[]>>
  >({});
  const [addSubscriptionItem, setAddSubscriptionItem] = useState<
    boolean | null
  >(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [editingItem, setEditingItem] = useState<PosMenuItem | null>(null);
  const [editForm, setEditForm] = useState<Partial<MenuItemForm>>({});
  const [editErrors, setEditErrors] = useState<
    Partial<Record<string, string[]>>
  >({});
  const [editSubscriptionItem, setEditSubscriptionItem] = useState<
    boolean | null
  >(null);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useQuery(
    menuQueries.list({
      category: activeCategory === "all" ? undefined : activeCategory,
      search: debouncedSearch || undefined,
      page,
    }),
  );
  const items = data?.data;
  const meta = data?.meta;

  // The ingredient-mapping picker needs the complete, unpaginated list
  // (Requirement 12.4), not the Menu Mgmt tab's own paginated fetch above.
  const { data: inventoryOptions } = useQuery(inventoryQueries.options());

  const activeInventoryItems =
    inventoryOptions?.data.filter((i) => !i.is_archived) ?? [];

  // category/search are now sent as request params and filtered server-side
  // (Requirement 13); the fetched page is already the filtered result set.
  const filteredItems = items ?? [];
  const hasActiveFilter = activeCategory !== "all" || debouncedSearch !== "";

  function handleCategoryChange(category: CategoryFilter) {
    setActiveCategory(category);
    setPage(1);
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  const addMutation = useMutation({
    mutationFn: posMenuItemApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      setForm({ name: "", price: "" });
      setAddSubscriptionItem(null);
      toast.success("Menu item added.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to add item."),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateMenuItemPayload;
    }) => posMenuItemApi.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      setEditingItem(null);
      toast.success("Menu item updated.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to update item."),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: number) => posMenuItemApi.toggle(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      toast.success("Availability updated.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to toggle item."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => posMenuItemApi.destroy(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      setDeletingId(null);
      toast.success("Menu item deleted.");
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to delete item.");
    },
  });

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const result = menuItemSchema.safeParse(form);
    if (!result.success) {
      setFormErrors(z.flattenError(result.error).fieldErrors);
      toast.error("Please fix the highlighted fields before continuing.");
      return;
    }
    setFormErrors({});
    addMutation.mutate({
      ...result.data,
      is_subscription_item: addSubscriptionItem,
    });
  }

  function openEdit(item: PosMenuItem) {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      price: item.price,
      category: item.category,
    });
    setEditSubscriptionItem(item.is_subscription_item);
    setEditErrors({});
  }

  function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    const result = menuItemSchema.safeParse(editForm);
    if (!result.success) {
      setEditErrors(z.flattenError(result.error).fieldErrors);
      toast.error("Please fix the highlighted fields before continuing.");
      return;
    }
    setEditErrors({});
    updateMutation.mutate({
      id: editingItem.id,
      payload: { ...result.data, is_subscription_item: editSubscriptionItem },
    });
  }

  if (isError) {
    return (
      <p className="text-sm text-destructive">Failed to load menu items.</p>
    );
  }

  return (
    <div className="space-y-6">
      <AddMenuItemForm
        form={form}
        setForm={setForm}
        formErrors={formErrors}
        addSubscriptionItem={addSubscriptionItem}
        setAddSubscriptionItem={setAddSubscriptionItem}
        categories={CATEGORIES}
        onSubmit={handleAdd}
        isPending={addMutation.isPending}
      />

      <div className="space-y-3">
        <div>
          <Label htmlFor="menu-search" className="sr-only">
            Search menu items
          </Label>
          <Input
            id="menu-search"
            placeholder="Search menu items…"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTER_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              aria-pressed={activeCategory === cat.value}
              onClick={() => handleCategoryChange(cat.value)}
              className={cn(
                "rounded-full px-3.5 py-1 text-sm font-medium transition-colors",
                activeCategory === cat.value
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-background text-foreground hover:border-primary/50",
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div
              key={k}
              className="h-24 animate-pulse rounded-lg border border-border bg-muted"
            />
          ))}
        </div>
      ) : !filteredItems.length ? (
        // category/search are now applied server-side, so an empty page can
        // mean either an empty catalog or a filter with no matches — only the
        // latter gets "Clear filters".
        hasActiveFilter ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-muted-foreground">
              No items match your search.
            </p>
            <button
              type="button"
              className="text-sm text-primary hover:underline"
              onClick={() => {
                setSearch("");
                setActiveCategory("all");
                setPage(1);
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No menu items yet.</p>
        )
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <MenuItemCard
              key={item.id}
              item={item}
              inventoryItems={activeInventoryItems}
              onToggle={() => toggleMutation.mutate(item.id)}
              onEdit={() => openEdit(item)}
              onDelete={() => setDeletingId(item.id)}
              isToggling={
                toggleMutation.isPending && toggleMutation.variables === item.id
              }
            />
          ))}
        </div>
      )}

      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(page - 1) * meta.per_page + 1}–
            {Math.min(page * meta.per_page, meta.total)} of {meta.total}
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

      <EditMenuItemDialog
        open={editingItem !== null}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
        editForm={editForm}
        setEditForm={setEditForm}
        editErrors={editErrors}
        editSubscriptionItem={editSubscriptionItem}
        setEditSubscriptionItem={setEditSubscriptionItem}
        categories={CATEGORIES}
        onSubmit={handleEdit}
        onCancel={() => setEditingItem(null)}
        isPending={updateMutation.isPending}
      />

      <DeleteMenuItemDialog
        open={deletingId !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingId(null);
        }}
        onCancel={() => setDeletingId(null)}
        onConfirm={() =>
          deletingId !== null && deleteMutation.mutate(deletingId)
        }
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
