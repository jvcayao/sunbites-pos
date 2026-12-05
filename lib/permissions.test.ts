import { can, type Capability } from "./permissions";

const ROLES = ["admin", "manager", "supervisor", "cashier"] as const;

function user(roles: string[]) {
  return { roles };
}

/**
 * Mirrors design.md Appendix B.3's "UI roles" column exactly, independent
 * of lib/permissions.ts's own CAPABILITIES map, so this test can actually
 * catch a typo in that map rather than just restating it.
 */
const EXPECTED: Record<Capability, readonly string[]> = {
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
};

describe("can", () => {
  for (const [capability, allowedRoles] of Object.entries(EXPECTED) as [
    Capability,
    readonly string[],
  ][]) {
    describe(capability, () => {
      for (const role of ROLES) {
        const expected = allowedRoles.includes(role);
        it(`${expected ? "allows" : "denies"} ${role}`, () => {
          expect(can(user([role]), capability)).toBe(expected);
        });
      }
    });
  }

  it("denies a null user", () => {
    expect(can(null, "students.delete")).toBe(false);
  });

  it("denies an undefined user", () => {
    expect(can(undefined, "students.delete")).toBe(false);
  });

  it("allows a multi-role user if any one role matches", () => {
    expect(can(user(["cashier", "supervisor"]), "students.change-type")).toBe(
      true,
    );
  });

  it("denies a multi-role user if no role matches", () => {
    expect(can(user(["cashier", "supervisor"]), "students.waive-credit")).toBe(
      false,
    );
  });
});
