import React from "react";
import { http, HttpResponse } from "msw";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { server } from "@/__tests__/mocks/server";
import { DO_NOT_FAKE } from "@/__tests__/clock";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { useAuthStore, type AuthState } from "@/lib/store/auth";
import type { EligibleParent } from "@/types/reminder";
import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ---------------------------------------------------------------------------
// Mock next/navigation
// ---------------------------------------------------------------------------

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

// ---------------------------------------------------------------------------
// Mock shadcn Select — radix/Base UI portals don't work in jsdom. Forwards
// the aria-label from SelectTrigger, as app/(kitchen)/students/student-list
// .test.tsx already does, because there are two Selects on this page.
// ---------------------------------------------------------------------------

jest.mock("@/components/ui/select", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require("react");

  return {
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value: string;
      onValueChange: (v: string) => void;
      children: React.ReactNode;
    }) => {
      const kids = Array.isArray(children) ? children : [children];
      const trigger = kids.find(
        (c: unknown) =>
          React.isValidElement(c) &&
          (c as React.ReactElement<{ "aria-label"?: string }>).props[
            "aria-label"
          ],
      ) as React.ReactElement<{ "aria-label"?: string }> | undefined;
      const content = kids.find((c) => c !== trigger) as
        React.ReactElement<{ children: React.ReactNode }> | undefined;
      return (
        <select
          aria-label={trigger?.props["aria-label"]}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
        >
          {content?.props.children}
        </select>
      );
    },
    SelectTrigger: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectValue: () => null,
    SelectContent: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children: React.ReactNode;
    }) => <option value={value}>{children}</option>,
  };
});

// ---------------------------------------------------------------------------
// Mock useAuthStore
// ---------------------------------------------------------------------------

jest.mock("@/lib/store/auth", () => {
  const actual = jest.requireActual(
    "@/lib/store/auth",
  ) as typeof import("@/lib/store/auth");
  return {
    ...actual,
    useAuthStore: Object.assign(jest.fn(), {
      getState: actual.useAuthStore.getState,
      setState: actual.useAuthStore.setState,
    }),
  };
});

const mockUseAuthStore = jest.mocked(useAuthStore);

const activeBranch = { id: 1, name: "Main Branch", slug: "main-branch" };

const baseUser = {
  id: 1,
  first_name: "Admin",
  last_name: "User",
  full_name: "Admin User",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [activeBranch],
};

function mockAuth(
  roles: string[],
  branch: typeof activeBranch | null = activeBranch,
) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: { ...baseUser, roles },
      activeBranch: branch,
      token: "test-token",
      login: jest.fn(),
      logout: jest.fn(),
      setActiveBranch: jest.fn(),
    } as AuthState),
  );
}

// ---------------------------------------------------------------------------
// Import page (after mocks)
// ---------------------------------------------------------------------------

import RemindersPage from "./page";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const ana: EligibleParent = {
  id: 1,
  full_name: "Ana Reyes",
  email: "ana@example.com",
  total_send_count: 0,
  has_overdue: false,
  unpaid_periods: [
    {
      school_month: "july",
      year: 2026,
      was_sent: false,
      last_sent_at: null,
      send_count: 0,
      total_amount: 1500,
      students: [
        {
          id: 10,
          full_name: "Leo Reyes",
          student_number: "A-001",
          amount: 1500,
        },
      ],
    },
  ],
};

const ben: EligibleParent = {
  id: 2,
  full_name: "Ben Cruz",
  email: "ben@example.com",
  total_send_count: 1,
  has_overdue: true,
  unpaid_periods: [
    {
      school_month: "june",
      year: 2026,
      was_sent: true,
      last_sent_at: "2026-07-01 00:00:00",
      send_count: 1,
      total_amount: 1500,
      students: [
        {
          id: 11,
          full_name: "Cara Cruz",
          student_number: "B-002",
          amount: 1500,
        },
      ],
    },
    {
      school_month: "july",
      year: 2026,
      was_sent: false,
      last_sent_at: null,
      send_count: 0,
      total_amount: 1500,
      students: [
        {
          id: 11,
          full_name: "Cara Cruz",
          student_number: "B-002",
          amount: 1500,
        },
      ],
    },
  ],
};

const carmen: EligibleParent = {
  id: 3,
  full_name: "Carmen Dela Cruz",
  email: "carmen@example.com",
  total_send_count: 2,
  has_overdue: false,
  unpaid_periods: [
    {
      school_month: "june",
      year: 2026,
      was_sent: true,
      last_sent_at: "2026-07-01 00:00:00",
      send_count: 1,
      total_amount: 1500,
      students: [
        {
          id: 12,
          full_name: "Dino Dela Cruz",
          student_number: "C-003",
          amount: 1500,
        },
      ],
    },
    {
      school_month: "july",
      year: 2026,
      was_sent: true,
      last_sent_at: "2026-08-01 00:00:00",
      send_count: 1,
      total_amount: 1500,
      students: [
        {
          id: 12,
          full_name: "Dino Dela Cruz",
          student_number: "C-003",
          amount: 1500,
        },
      ],
    },
  ],
};

function meta(total: number) {
  return { current_page: 1, last_page: 1, per_page: 25, total };
}

function setupParents(
  parents: EligibleParent[],
  onRequest?: (url: string) => void,
) {
  server.use(
    http.get(`${API}/reminders/eligible-parents`, ({ request }) => {
      onRequest?.(request.url);
      return HttpResponse.json({ data: parents, meta: meta(parents.length) });
    }),
  );
}

beforeEach(() => {
  mockPush.mockClear();
  mockAuth(["admin"]);
  setupParents([]);
});

describe("RemindersPage", () => {
  // -------------------------------------------------------------------------
  // States
  // -------------------------------------------------------------------------

  it("shows a loading skeleton before eligible parents arrive", async () => {
    server.use(
      http.get(
        `${API}/reminders/eligible-parents`,
        () => new Promise(() => {}),
      ),
    );
    render(<RemindersPage />);

    await waitFor(() => {
      expect(
        document.querySelectorAll('[class*="animate-pulse"]').length,
      ).toBeGreaterThan(0);
    });
    expectRenderFixture("loading");
  });

  it("shows the empty-state row when there are no eligible parents", async () => {
    setupParents([]);
    render(<RemindersPage />);

    expect(
      await screen.findByText("No eligible parents found."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the same empty-state row when the request fails — no error UI exists", async () => {
    server.use(
      http.get(`${API}/reminders/eligible-parents`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<RemindersPage />);

    // The page has no isError branch: a failed request settles to the same
    // "parents.length === 0" empty row as a genuinely empty list, silently.
    expect(
      await screen.findByText("No eligible parents found."),
    ).toBeInTheDocument();
  });

  it("shows the empty-state row (no request made) when there is no active branch", async () => {
    mockAuth(["admin"], null);
    let requested = false;
    setupParents([], () => {
      requested = true;
    });
    render(<RemindersPage />);

    expect(
      await screen.findByText("No eligible parents found."),
    ).toBeInTheDocument();
    expect(requested).toBe(false);
  });

  it("renders parent rows with name, email, students, periods and status badge", async () => {
    setupParents([ana, ben, carmen]);
    render(<RemindersPage />);

    expect(await screen.findByText("Ana Reyes")).toBeInTheDocument();
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    expect(screen.getByText("Leo Reyes")).toBeInTheDocument();
    expect(screen.getAllByText("1 unpaid")).toHaveLength(1);
    expect(screen.getAllByText("2 unpaid")).toHaveLength(2);

    // Status badges (query by <span>, since "Unsent" is also a status pill button)
    expect(
      screen.getByText("Unsent", { selector: "span" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Partial (1×)")).toBeInTheDocument();
    expect(screen.getByText("All Sent ✓")).toBeInTheDocument();

    // Overdue warning icon only for Ben
    expect(screen.getByLabelText("Has overdue payments")).toBeInTheDocument();

    expectRenderFixture("loaded");
  });

  // -------------------------------------------------------------------------
  // Roles
  // -------------------------------------------------------------------------

  it.each(["admin", "manager"])(
    "shows the selection column and Send button for role %s",
    async (role) => {
      mockAuth([role]);
      setupParents([ana]);
      const user = userEvent.setup();
      render(<RemindersPage />);

      await screen.findByText("Ana Reyes");
      expect(
        screen.getByRole("button", { name: "Select Ana Reyes" }),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: "Select Ana Reyes" }),
      );
      expect(
        screen.getByRole("button", { name: "Send (1)" }),
      ).toBeInTheDocument();
    },
  );

  it.each(["supervisor", "cashier"])(
    "hides the selection column and Send button for role %s",
    async (role) => {
      mockAuth([role]);
      setupParents([ana]);
      render(<RemindersPage />);

      await screen.findByText("Ana Reyes");
      expect(
        screen.queryByRole("button", { name: "Select Ana Reyes" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /select all|deselect all/i }),
      ).not.toBeInTheDocument();
      // The View action is still available regardless of role.
      expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
    },
  );

  it("widens the empty-state colSpan when the selection column is hidden (6 vs 7 columns)", async () => {
    mockAuth(["cashier"]);
    setupParents([]);
    render(<RemindersPage />);

    const cell = await screen.findByText("No eligible parents found.");
    expect(cell.closest("td")).toHaveAttribute("colspan", "6");
  });

  // -------------------------------------------------------------------------
  // Selection
  // -------------------------------------------------------------------------

  it("selecting a row shows the Send button with the selected count", async () => {
    setupParents([ana, ben]);
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    expect(
      screen.queryByRole("button", { name: /^Send \(/ }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Select Ana Reyes" }));
    expect(
      screen.getByRole("button", { name: "Send (1)" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Select Ben Cruz" }));
    expect(
      screen.getByRole("button", { name: "Send (2)" }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Deselect Ana Reyes" }),
    );
    expect(
      screen.getByRole("button", { name: "Send (1)" }),
    ).toBeInTheDocument();
  });

  it("disables the row checkbox for an all-sent parent", async () => {
    setupParents([carmen]);
    render(<RemindersPage />);

    await screen.findByText("Carmen Dela Cruz");
    expect(
      screen.getByRole("button", { name: "Select Carmen Dela Cruz" }),
    ).toBeDisabled();
  });

  it("select-all toggles only the selectable (not-all-sent) rows", async () => {
    setupParents([ana, ben, carmen]);
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    await user.click(screen.getByRole("button", { name: "Select all" }));

    expect(
      screen.getByRole("button", { name: "Send (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Deselect Ana Reyes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Deselect Ben Cruz" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Deselect all" }));
    expect(
      screen.queryByRole("button", { name: /^Send \(/ }),
    ).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Filters / requests
  // -------------------------------------------------------------------------

  it("sends the status query param for a status pill, and omits it for 'All'", async () => {
    const urls: string[] = [];
    setupParents([], (u) => urls.push(u));
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("No eligible parents found.");
    const before = urls.length;

    await user.click(screen.getByRole("button", { name: "Overdue" }));
    await waitFor(() => expect(urls.length).toBeGreaterThan(before));
    expect(new URL(urls.at(-1) as string).searchParams.get("status")).toBe(
      "overdue",
    );

    await user.click(screen.getByRole("button", { name: "All" }));
    await waitFor(() =>
      expect(new URL(urls.at(-1) as string).searchParams.has("status")).toBe(
        false,
      ),
    );
  });

  it("clicking a status pill clears the current selection", async () => {
    setupParents([ana]);
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    await user.click(screen.getByRole("button", { name: "Select Ana Reyes" }));
    expect(
      screen.getByRole("button", { name: "Send (1)" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Unsent" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /^Send \(/ }),
      ).not.toBeInTheDocument(),
    );
  });

  it("sends the school_month query param, and omits it for 'All Months'", async () => {
    const urls: string[] = [];
    setupParents([], (u) => urls.push(u));
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("No eligible parents found.");
    const before = urls.length;

    await user.selectOptions(
      screen.getByRole("combobox", { name: "School month filter" }),
      "july",
    );
    await waitFor(() => expect(urls.length).toBeGreaterThan(before));
    expect(
      new URL(urls.at(-1) as string).searchParams.get("school_month"),
    ).toBe("july");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "School month filter" }),
      "all",
    );
    await waitFor(() =>
      expect(
        new URL(urls.at(-1) as string).searchParams.has("school_month"),
      ).toBe(false),
    );
  });

  it("sends the school_year query param as a number, pinned to a fixed clock for a deterministic option", async () => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    try {
      const urls: string[] = [];
      setupParents([], (u) => urls.push(u));
      const user = userEvent.setup();
      render(<RemindersPage />);

      await screen.findByText("No eligible parents found.");
      const before = urls.length;

      await user.selectOptions(
        screen.getByRole("combobox", { name: "School year filter" }),
        "2026",
      );
      await waitFor(() => expect(urls.length).toBeGreaterThan(before));
      expect(
        new URL(urls.at(-1) as string).searchParams.get("school_year"),
      ).toBe("2026");
    } finally {
      jest.useRealTimers();
    }
  });

  it("sends the search term as a query param (debounced via startTransition)", async () => {
    const urls: string[] = [];
    setupParents([], (u) => urls.push(u));
    render(<RemindersPage />);
    await screen.findByText("No eligible parents found.");

    await userEvent.type(screen.getByPlaceholderText("Search parents…"), "ana");

    await waitFor(() => {
      expect(
        urls.some((u) => new URL(u).searchParams.get("search") === "ana"),
      ).toBe(true);
    });
  });

  it("does not send a page or per_page query param (no pagination UI exists)", async () => {
    const urls: string[] = [];
    setupParents([], (u) => urls.push(u));
    render(<RemindersPage />);
    await screen.findByText("No eligible parents found.");

    expect(new URL(urls[0]).searchParams.has("page")).toBe(false);
    expect(new URL(urls[0]).searchParams.has("per_page")).toBe(false);
  });

  // -------------------------------------------------------------------------
  // Send action
  // -------------------------------------------------------------------------

  it("sends directly (no dialog, no force) when none of the selected parents were sent to before", async () => {
    let sentBody: Record<string, unknown> = {};
    setupParents([ana]);
    server.use(
      http.post(`${API}/reminders/send`, async ({ request }) => {
        sentBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ sent: 1, skipped: 0, skipped_names: [] });
      }),
    );
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    await user.click(screen.getByRole("button", { name: "Select Ana Reyes" }));
    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    expect(
      screen.queryByText("Already sent to some parents"),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(sentBody).toEqual({ parent_ids: [1] }));
    // sonner renders the toast text twice in jsdom (H12) — assert the first match.
    expect(
      (await screen.findAllByText("Reminders sent to 1 parent."))[0],
    ).toBeInTheDocument();
    // Selection clears after success.
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /^Send \(/ }),
      ).not.toBeInTheDocument(),
    );
  });

  it("pluralizes the success toast for more than one parent", async () => {
    setupParents([ana, { ...ben, total_send_count: 0 }]);
    server.use(
      http.post(`${API}/reminders/send`, () =>
        HttpResponse.json({ sent: 2, skipped: 0, skipped_names: [] }),
      ),
    );
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    await user.click(screen.getByRole("button", { name: "Select all" }));
    await user.click(screen.getByRole("button", { name: "Send (2)" }));

    expect(
      (await screen.findAllByText("Reminders sent to 2 parents."))[0],
    ).toBeInTheDocument();
  });

  it("opens the duplicate-send dialog when a selected parent already received a reminder", async () => {
    setupParents([ben]);
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ben Cruz");
    await user.click(screen.getByRole("button", { name: "Select Ben Cruz" }));
    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    expect(
      await screen.findByText("Already sent to some parents"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ben Cruz", { selector: "li" }),
    ).toBeInTheDocument();
  });

  it("Cancel closes the duplicate-send dialog without sending", async () => {
    let sendCalled = false;
    setupParents([ben]);
    server.use(
      http.post(`${API}/reminders/send`, () => {
        sendCalled = true;
        return HttpResponse.json({ sent: 1, skipped: 0, skipped_names: [] });
      }),
    );
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ben Cruz");
    await user.click(screen.getByRole("button", { name: "Select Ben Cruz" }));
    await user.click(screen.getByRole("button", { name: "Send (1)" }));
    await screen.findByText("Already sent to some parents");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(
        screen.queryByText("Already sent to some parents"),
      ).not.toBeInTheDocument(),
    );
    expect(sendCalled).toBe(false);
  });

  it("'Send to all anyway' sends force: true and closes the dialog on success", async () => {
    let sentBody: Record<string, unknown> = {};
    setupParents([ben]);
    server.use(
      http.post(`${API}/reminders/send`, async ({ request }) => {
        sentBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ sent: 1, skipped: 0, skipped_names: [] });
      }),
    );
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ben Cruz");
    await user.click(screen.getByRole("button", { name: "Select Ben Cruz" }));
    await user.click(screen.getByRole("button", { name: "Send (1)" }));
    await screen.findByText("Already sent to some parents");

    await user.click(
      screen.getByRole("button", { name: "Send to all anyway" }),
    );

    await waitFor(() =>
      expect(sentBody).toEqual({ parent_ids: [2], force: true }),
    );
    expect(
      (await screen.findAllByText("Reminders sent to 1 parent."))[0],
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Already sent to some parents"),
    ).not.toBeInTheDocument();
  });

  it("shows an error toast and keeps the selection when the send request fails", async () => {
    setupParents([ana]);
    server.use(
      http.post(`${API}/reminders/send`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    await user.click(screen.getByRole("button", { name: "Select Ana Reyes" }));
    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    expect(
      (
        await screen.findAllByText(
          "Failed to send reminders. Please try again.",
        )
      )[0],
    ).toBeInTheDocument();
    // The selection is not cleared on error — onError doesn't touch it.
    expect(
      screen.getByRole("button", { name: "Send (1)" }),
    ).toBeInTheDocument();
  });

  it("re-fetches eligible-parents after a successful send (query invalidation)", async () => {
    const urls: string[] = [];
    setupParents([ana], (u) => urls.push(u));
    server.use(
      http.post(`${API}/reminders/send`, () =>
        HttpResponse.json({ sent: 1, skipped: 0, skipped_names: [] }),
      ),
    );
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    const before = urls.length;
    await user.click(screen.getByRole("button", { name: "Select Ana Reyes" }));
    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(before));
  });

  // -------------------------------------------------------------------------
  // Navigation
  // -------------------------------------------------------------------------

  it("the View button navigates to /reminders/:id", async () => {
    setupParents([ana]);
    const user = userEvent.setup();
    render(<RemindersPage />);

    await screen.findByText("Ana Reyes");
    await user.click(screen.getByRole("button", { name: "View" }));

    expect(mockPush).toHaveBeenCalledWith("/reminders/1");
  });
});
