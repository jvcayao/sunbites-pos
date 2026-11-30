"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { AlertCircle } from "lucide-react";

import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { posMenuItemApi } from "@/lib/api/pos-menu-items";
import { inventoryApi } from "@/lib/api/inventory";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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

const menuItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  price: z
    .string()
    .min(1, "Price is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0,
      "Must be a valid price",
    ),
  category: z.enum(["meal", "snack", "drink", "extra"] as const, {
    error: "Category is required",
  }),
});

type MenuItemForm = z.infer<typeof menuItemSchema>;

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

  const {
    data: items,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["pos-menu-items"],
    queryFn: posMenuItemApi.list,
  });

  const { data: inventoryItems } = useQuery({
    queryKey: ["references-inventory"],
    queryFn: inventoryApi.list,
  });

  const activeInventoryItems =
    inventoryItems?.filter((i) => !i.is_archived) ?? [];

  const filteredItems = (items ?? []).filter((item) => {
    const matchesCategory =
      activeCategory === "all" || item.category === activeCategory;
    const matchesSearch =
      !debouncedSearch ||
      item.name.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const addMutation = useMutation({
    mutationFn: posMenuItemApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pos-menu-items"] });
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
      queryClient.invalidateQueries({ queryKey: ["pos-menu-items"] });
      setEditingItem(null);
      toast.success("Menu item updated.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to update item."),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: number) => posMenuItemApi.toggle(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["pos-menu-items"] }),
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to toggle item."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => posMenuItemApi.destroy(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pos-menu-items"] });
      setDeletingId(null);
      toast.success("Menu item deleted.");
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to delete item.");
      setDeletingId(null);
    },
  });

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const result = menuItemSchema.safeParse(form);
    if (!result.success) {
      setFormErrors(result.error.flatten().fieldErrors);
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
      setEditErrors(result.error.flatten().fieldErrors);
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
      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold text-foreground">
          Add New Item
        </h3>
        <form onSubmit={handleAdd} noValidate className="flex flex-wrap gap-3">
          <div className="min-w-[160px] flex-1 space-y-1">
            <Label htmlFor="new-name">Name</Label>
            <Input
              id="new-name"
              value={form.name ?? ""}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              aria-invalid={!!formErrors.name}
            />
            {formErrors.name && (
              <p
                role="alert"
                className="flex items-center gap-1 text-xs text-destructive"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {formErrors.name[0]}
              </p>
            )}
          </div>
          <div className="w-28 space-y-1">
            <Label htmlFor="new-price">Price (₱)</Label>
            <Input
              id="new-price"
              type="number"
              min="0"
              step="0.01"
              value={form.price ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, price: e.target.value }))
              }
              aria-invalid={!!formErrors.price}
            />
            {formErrors.price && (
              <p
                role="alert"
                className="flex items-center gap-1 text-xs text-destructive"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {formErrors.price[0]}
              </p>
            )}
          </div>
          <div className="w-36 space-y-1">
            <Label htmlFor="new-category">Category</Label>
            <Select
              value={form.category ?? ""}
              onValueChange={(v) =>
                setForm((p) => ({ ...p, category: v as MenuCategory }))
              }
            >
              <SelectTrigger
                id="new-category"
                aria-invalid={!!formErrors.category}
              >
                <SelectValue placeholder="Select…" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c} className="capitalize">
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {formErrors.category && (
              <p
                role="alert"
                className="flex items-center gap-1 text-xs text-destructive"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {formErrors.category[0]}
              </p>
            )}
          </div>
          <div className="w-44 space-y-1">
            <Label htmlFor="new-subscription-item">Subscription Eligible</Label>
            <Select
              value={
                addSubscriptionItem === true
                  ? "true"
                  : addSubscriptionItem === false
                    ? "false"
                    : "unset"
              }
              onValueChange={(v) =>
                setAddSubscriptionItem(
                  v === "true" ? true : v === "false" ? false : null,
                )
              }
            >
              <SelectTrigger id="new-subscription-item">
                <SelectValue placeholder="Select…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">Not configured</SelectItem>
                <SelectItem value="true">Yes — subscription covered</SelectItem>
                <SelectItem value="false">No — regular only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={addMutation.isPending}>
              {addMutation.isPending ? "Adding…" : "+ Add Item"}
            </Button>
          </div>
        </form>
      </div>

      <div className="space-y-3">
        <div>
          <Label htmlFor="menu-search" className="sr-only">
            Search menu items
          </Label>
          <Input
            id="menu-search"
            placeholder="Search menu items…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTER_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              aria-pressed={activeCategory === cat.value}
              onClick={() => setActiveCategory(cat.value)}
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
      ) : !items?.length ? (
        <p className="text-sm text-muted-foreground">No menu items yet.</p>
      ) : !filteredItems.length ? (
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
            }}
          >
            Clear filters
          </button>
        </div>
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

      {/* Edit dialog */}
      <Dialog
        open={editingItem !== null}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Menu Item</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEdit} noValidate className="space-y-4 pt-1">
            <div className="space-y-1">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={editForm.name ?? ""}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, name: e.target.value }))
                }
                aria-invalid={!!editErrors.name}
              />
              {editErrors.name && (
                <p
                  role="alert"
                  className="flex items-center gap-1 text-xs text-destructive"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {editErrors.name[0]}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-price">Price (₱)</Label>
              <Input
                id="edit-price"
                type="number"
                min="0"
                step="0.01"
                value={editForm.price ?? ""}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, price: e.target.value }))
                }
                aria-invalid={!!editErrors.price}
              />
              {editErrors.price && (
                <p
                  role="alert"
                  className="flex items-center gap-1 text-xs text-destructive"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {editErrors.price[0]}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-category">Category</Label>
              <Select
                value={editForm.category ?? ""}
                onValueChange={(v) =>
                  setEditForm((p) => ({ ...p, category: v as MenuCategory }))
                }
              >
                <SelectTrigger
                  id="edit-category"
                  aria-invalid={!!editErrors.category}
                >
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c} className="capitalize">
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {editErrors.category && (
                <p
                  role="alert"
                  className="flex items-center gap-1 text-xs text-destructive"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {editErrors.category[0]}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-subscription-item">
                Subscription Eligible
              </Label>
              <Select
                value={
                  editSubscriptionItem === true
                    ? "true"
                    : editSubscriptionItem === false
                      ? "false"
                      : "unset"
                }
                onValueChange={(v) =>
                  setEditSubscriptionItem(
                    v === "true" ? true : v === "false" ? false : null,
                  )
                }
              >
                <SelectTrigger id="edit-subscription-item">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unset">Not configured</SelectItem>
                  <SelectItem value="true">
                    Yes — subscription covered
                  </SelectItem>
                  <SelectItem value="false">No — regular only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving…" : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog
        open={deletingId !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Menu Item</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this menu item? This action cannot
            be undone.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeletingId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() =>
                deletingId !== null && deleteMutation.mutate(deletingId)
              }
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
