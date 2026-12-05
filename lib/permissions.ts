import type { AuthUser } from "@/types/auth";

type Role = "admin" | "manager" | "supervisor" | "cashier";

/**
 * What each role may do in the POS UI. Each entry mirrors today's UI role
 * list exactly (design.md Appendix B.3, H19) -- including where that
 * disagrees with the backend's own `role:` middleware. A mismatch is a
 * tracked F-item for a later PR, not something to fix here.
 */
const CAPABILITIES = {
  "students.toggle-payment": ["admin", "manager"],
  "students.manage-status": ["admin", "manager"],
  "students.waive-credit": ["admin"],
  "students.void-top-up-any-day": ["admin"],
  "students.change-type": ["admin", "manager", "supervisor"],
  "students.delete": ["admin"],
  "students.manage-contacts": ["admin", "manager", "supervisor"],
  "students.resend-activation": ["admin", "manager"],
  "students.void-top-up": ["admin", "manager", "supervisor"],

  "pre-registrations.edit": ["admin", "manager", "supervisor"],
  "pre-registrations.act": ["admin", "manager"],

  "reminders.send": ["admin", "manager"],

  "nav.reminders": ["admin", "manager", "supervisor"],
  "nav.announcements": ["admin", "manager", "supervisor"],
  "nav.pre-registrations": ["admin", "manager", "supervisor"],
  "nav.reports-all": ["admin", "manager"],
  "nav.reports-supervisor": ["admin", "manager", "supervisor"],
  "nav.users": ["admin"],
  "nav.system-settings": ["admin"],
  "nav.parents": ["admin", "manager"],

  "reports.export": ["admin", "manager"],

  "users.edit": ["admin"],

  "references.branches": ["admin"],
  "references.subscription-config": ["admin"],
  "references.meal-planner-edit": ["admin", "manager"],
  "references.inventory-archive": ["admin", "manager"],

  "pos.menu-tab": ["admin", "manager"],
  "pos.inventory-tab": ["admin", "manager", "supervisor"],
  "pos.void-order": ["admin", "manager", "supervisor"],
  "pos.discount": ["admin", "manager"],
  "pos.delete-last-item": ["admin", "manager", "supervisor"],
  "pos.cashier-only": ["cashier"],

  "enrollment.pick-branch": ["admin"],

  "branch.list-all": ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(
  user: Pick<AuthUser, "roles"> | null | undefined,
  capability: Capability,
): boolean {
  return (
    user?.roles.some((role) =>
      (CAPABILITIES[capability] as readonly string[]).includes(role),
    ) ?? false
  );
}
