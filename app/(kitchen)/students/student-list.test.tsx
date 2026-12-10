import React from "react";
import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { useAuthStore, type AuthState } from "@/lib/store/auth";
import {
  paginatedNonSubFixture,
  paginatedStudentsFixture,
  paginatedSubscriptionFixture,
  studentFixture,
} from "@/__tests__/mocks/handlers";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";
import { fetchAuthorizedImageUrl } from "@/lib/api/photos";
import StudentsPage from "./page";
import Loading from "./loading";

import type { ApiError } from "@/types/auth";
import type { PaginatedStudents, Student } from "@/types/student";

jest.mock("@/lib/api/photos", () => ({
  fetchAuthorizedImageUrl: jest.fn(),
}));
const mockFetchAuthorizedImageUrl = jest.mocked(fetchAuthorizedImageUrl);

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/students",
}));

// radix/base-ui portals don't work in jsdom; forward the aria-label from
// whichever child (SelectTrigger) declares one onto a plain native <select>.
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

const adminUser = {
  id: 1,
  first_name: "Admin",
  last_name: "User",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

/** The real mutation endpoints return a bare fresh() student, without these. */
function asMutationResponse(
  student: Student,
): Omit<Student, "contacts" | "monthly_payments" | "wallet_balance"> {
  const clone: Partial<Student> = { ...student };
  delete clone.contacts;
  delete clone.monthly_payments;
  delete clone.wallet_balance;
  return clone as Omit<
    Student,
    "contacts" | "monthly_payments" | "wallet_balance"
  >;
}

function setRoles(roles: string[]) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: { ...adminUser, roles },
      activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
      token: "test-token",
    } as AuthState),
  );
}

/** Mirrors the real dispatch in __tests__/mocks/handlers.ts, plus `deleted`, which the
 * default handler there doesn't branch on. */
function mockStudentsList(
  overrides: {
    subscription?: PaginatedStudents;
    nonSubscription?: PaginatedStudents;
    deleted?: PaginatedStudents;
    onRequest?: (url: URL) => void;
  } = {},
) {
  server.use(
    http.get(`${API}/students`, ({ request }) => {
      const url = new URL(request.url);
      overrides.onRequest?.(url);
      if (url.searchParams.get("deleted") === "1") {
        return HttpResponse.json(
          overrides.deleted ?? {
            ...paginatedStudentsFixture,
            data: [],
            meta: { ...paginatedStudentsFixture.meta, total: 0 },
          },
        );
      }
      const type = url.searchParams.get("type");
      if (type === "subscription") {
        return HttpResponse.json(
          overrides.subscription ?? paginatedSubscriptionFixture,
        );
      }
      if (type === "non_subscription") {
        return HttpResponse.json(
          overrides.nonSubscription ?? paginatedNonSubFixture,
        );
      }
      return HttpResponse.json(paginatedStudentsFixture);
    }),
  );
}

beforeEach(() => {
  mockPush.mockClear();
  setRoles(["admin"]);
  mockFetchAuthorizedImageUrl.mockReset();
});

describe("StudentsPage", () => {
  it("renders student list heading", async () => {
    render(<StudentsPage />);
    expect(await screen.findByText(/student portal/i)).toBeInTheDocument();
  });

  it("shows subscription student with name", async () => {
    render(<StudentsPage />);
    expect(await screen.findByText("Maria Santos")).toBeInTheDocument();
  });

  it("shows non-subscription student", async () => {
    render(<StudentsPage />);
    expect(await screen.findByText("Carlo Mendoza")).toBeInTheDocument();
  });

  it("shows enrollment status badge", async () => {
    render(<StudentsPage />);
    const enrolledBadges = await screen.findAllByText(/enrolled/i);
    expect(enrolledBadges.length).toBeGreaterThan(0);
  });

  it("shows credit badge when credit_balance > 0", async () => {
    render(<StudentsPage />);
    expect(await screen.findByText(/credit owed/i)).toBeInTheDocument();
  });

  it("shows type tabs for all, subscription, non-subscription", async () => {
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");
    const subButtons = screen.getAllByRole("button", { name: /subscription/i });
    expect(subButtons.length).toBeGreaterThan(0);
  });

  it("shows month payment badges for subscription student", async () => {
    render(<StudentsPage />);
    expect(await screen.findByText(/jun/i)).toBeInTheDocument();
  });

  it("non-subscription student row renders in the non-subscription section", async () => {
    render(<StudentsPage />);
    await screen.findByText("Carlo Mendoza");
    const nonSubHeadings = screen.getAllByText(/non-subscription students/i);
    expect(nonSubHeadings.length).toBeGreaterThan(0);
  });

  it("shows Enroll Student link", async () => {
    render(<StudentsPage />);
    const enrollLink = await screen.findByRole("link", {
      name: /enroll student/i,
    });
    expect(enrollLink).toHaveAttribute("href", "/enrollment");
  });

  it("filters to subscription tab when clicked", async () => {
    const user = userEvent.setup();
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    const tabs = screen.getAllByRole("button", { name: /subscription/i });
    const subTab = tabs.find((t) => t.textContent?.match(/subscription \(/i));
    if (subTab) {
      await user.click(subTab);
    }
    expect(screen.getByText("Maria Santos")).toBeInTheDocument();
  });

  it("shows search input", async () => {
    render(<StudentsPage />);
    expect(
      await screen.findByRole("textbox", { name: /search students/i }),
    ).toBeInTheDocument();
  });

  it("selects a student and shows floating bar", async () => {
    const user = userEvent.setup();
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[0]);

    expect(
      screen.getByRole("button", { name: /print qr codes/i }),
    ).toBeInTheDocument();
  });

  it("shows section headings in All tab", async () => {
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");
    const subHeadings = screen.getAllByText(/subscription students/i);
    expect(subHeadings.length).toBeGreaterThan(0);
    const nonSubHeadings = screen.getAllByText(/non-subscription students/i);
    expect(nonSubHeadings.length).toBeGreaterThan(0);
  });

  it("retains selected students from subscription section when switching tabs", async () => {
    const user = userEvent.setup();
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[0]);

    expect(
      screen.getByRole("button", { name: /print qr codes/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();

    const tabs = screen.getAllByRole("button", { name: /non-subscription/i });
    const nonSubTab = tabs.find((t) =>
      t.textContent?.toLowerCase().includes("non-subscription ("),
    );
    if (nonSubTab) await user.click(nonSubTab);

    expect(
      screen.getByRole("button", { name: /print qr codes/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("hides month and payment status filters on non-subscription tab", async () => {
    const user = userEvent.setup();
    render(<StudentsPage />);
    await screen.findByText("Carlo Mendoza");

    const tabs = screen.getAllByRole("button", { name: /non-subscription/i });
    const nonSubTab = tabs.find((t) =>
      t.textContent?.toLowerCase().includes("non-subscription ("),
    );
    if (nonSubTab) await user.click(nonSubTab);

    expect(
      screen.queryByRole("combobox", { name: /filter by month/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: /filter by payment status/i }),
    ).not.toBeInTheDocument();
  });

  it("hides month and payment status filters on all tab by default", async () => {
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    expect(
      screen.queryByRole("combobox", { name: /filter by month/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: /filter by payment status/i }),
    ).not.toBeInTheDocument();
  });

  it("mixed print batch includes students selected from both sections", async () => {
    const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
    const user = userEvent.setup();

    server.use(
      http.get(`${API}/students`, ({ request }) => {
        const url = new URL(request.url);
        const type = url.searchParams.get("type");
        if (type === "subscription")
          return HttpResponse.json(paginatedSubscriptionFixture);
        if (type === "non_subscription")
          return HttpResponse.json(paginatedNonSubFixture);
        return HttpResponse.json({
          ...paginatedNonSubFixture,
          data: [],
        } satisfies PaginatedStudents);
      }),
    );

    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[0]);
    expect(screen.getByText("1")).toBeInTheDocument();

    const tabs = screen.getAllByRole("button", { name: /non-subscription/i });
    const nonSubTab = tabs.find((t) =>
      t.textContent?.toLowerCase().includes("non-subscription ("),
    );
    if (nonSubTab) await user.click(nonSubTab);

    await screen.findByText("Carlo Mendoza");
    const newCheckboxes = screen.getAllByRole("checkbox");
    await user.click(newCheckboxes[0]);
    expect(screen.getByText("2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /print qr codes/i }));

    const cards = document.querySelectorAll("[data-qr-card]");
    expect(cards.length).toBe(2);

    const subCard = cards[0] as HTMLElement;
    expect(
      (subCard.firstElementChild as HTMLElement).style.backgroundColor,
    ).toBe("rgb(229, 50, 42)");

    const nonSubCard = cards[1] as HTMLElement;
    expect(
      (nonSubCard.firstElementChild as HTMLElement).style.backgroundColor,
    ).toBe("rgb(244, 180, 0)");
  });

  describe("PrintCard header colors in batch print modal", () => {
    it("renders a red header for subscription students", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      // checkboxes[0] = Maria Santos (subscription) — no select-all checkbox
      const checkboxes = screen.getAllByRole("checkbox");
      await user.click(checkboxes[0]);

      await user.click(screen.getByRole("button", { name: /print qr codes/i }));

      // PrintCard renders into a React Portal on document.body
      const card = document.querySelector("[data-qr-card]") as HTMLElement;
      expect(card).not.toBeNull();
      const header = card.firstElementChild as HTMLElement;
      expect(header.style.backgroundColor).toBe("rgb(229, 50, 42)");
    });

    it("renders a yellow header for non-subscription students", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Carlo Mendoza");

      // checkboxes[1] = Carlo Mendoza (non-subscription) — no select-all checkbox
      const checkboxes = screen.getAllByRole("checkbox");
      await user.click(checkboxes[1]);

      await user.click(screen.getByRole("button", { name: /print qr codes/i }));

      const card = document.querySelector("[data-qr-card]") as HTMLElement;
      expect(card).not.toBeNull();
      const header = card.firstElementChild as HTMLElement;
      expect(header.style.backgroundColor).toBe("rgb(244, 180, 0)");
    });
  });

  it("BatchQrModal dialog has sm:max-w-4xl class when cols defaults to 4", async () => {
    const user = userEvent.setup();
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[0]);
    await user.click(screen.getByRole("button", { name: /print qr codes/i }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("sm:max-w-4xl");
  });

  it("BatchQrModal dialog shrinks to sm:max-w-2xl when cols is changed to 3", async () => {
    const user = userEvent.setup();
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[0]);
    await user.click(screen.getByRole("button", { name: /print qr codes/i }));

    await user.click(screen.getByRole("button", { name: "3" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("sm:max-w-2xl");
    expect(dialog).not.toHaveClass("sm:max-w-4xl");
  });

  it("BatchQrModal defaults to 4 cards per row with button 4 highlighted", async () => {
    const user = userEvent.setup();
    render(<StudentsPage />);
    await screen.findByText("Maria Santos");

    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[0]);
    await user.click(screen.getByRole("button", { name: /print qr codes/i }));

    const btn4 = screen.getByRole("button", { name: "4" });
    expect(btn4).toHaveClass("font-semibold");

    const btn2 = screen.getByRole("button", { name: "2" });
    expect(btn2).not.toHaveClass("font-semibold");
  });

  describe("QrCard preview colors in batch print modal", () => {
    it("renders a red header in preview for subscription students", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      const checkboxes = screen.getAllByRole("checkbox");
      await user.click(checkboxes[0]);
      await user.click(screen.getByRole("button", { name: /print qr codes/i }));

      const previewCard = document.querySelector(
        "[data-qr-preview-card]",
      ) as HTMLElement;
      expect(previewCard).not.toBeNull();
      const header = previewCard.firstElementChild as HTMLElement;
      expect(header.style.backgroundColor).toBe("rgb(229, 50, 42)");
    });

    it("renders a yellow header in preview for non-subscription students", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Carlo Mendoza");

      const tabs = screen.getAllByRole("button", { name: /non-subscription/i });
      const nonSubTab = tabs.find((t) =>
        t.textContent?.toLowerCase().includes("non-subscription ("),
      );
      if (nonSubTab) await user.click(nonSubTab);

      const checkboxes = screen.getAllByRole("checkbox");
      await user.click(checkboxes[0]);
      await user.click(screen.getByRole("button", { name: /print qr codes/i }));

      const previewCard = document.querySelector(
        "[data-qr-preview-card]",
      ) as HTMLElement;
      expect(previewCard).not.toBeNull();
      const header = previewCard.firstElementChild as HTMLElement;
      expect(header.style.backgroundColor).toBe("rgb(244, 180, 0)");
    });
  });

  // ---------------------------------------------------------------------------
  // States (design §6.1)
  // ---------------------------------------------------------------------------

  describe("loading state", () => {
    it("shows skeleton placeholders while the students query is pending", async () => {
      const resolvers: Array<() => void> = [];
      server.use(
        http.get(`${API}/students`, ({ request }) => {
          const url = new URL(request.url);
          const type = url.searchParams.get("type");
          return new Promise((resolve) => {
            resolvers.push(() =>
              resolve(
                HttpResponse.json(
                  type === "subscription"
                    ? paginatedSubscriptionFixture
                    : paginatedNonSubFixture,
                ),
              ),
            );
          });
        }),
      );
      render(<StudentsPage />);
      await waitFor(() => {
        expect(
          document.querySelectorAll(".animate-pulse").length,
        ).toBeGreaterThan(0);
      });
      expectRenderFixture("loading");
      resolvers.forEach((resolve) => resolve());
      await screen.findByText("Maria Santos");
      await screen.findByText("Carlo Mendoza");
    });
  });

  describe("empty state", () => {
    it("shows the per-section empty message on the All tab when a section has no students", async () => {
      mockStudentsList({
        subscription: {
          ...paginatedSubscriptionFixture,
          data: [],
          meta: {
            ...paginatedSubscriptionFixture.meta,
            total: 0,
            from: null,
            to: null,
          },
        },
      });
      render(<StudentsPage />);
      expect(
        await screen.findByText("No subscription students found."),
      ).toBeInTheDocument();
      expect(screen.getByText("Carlo Mendoza")).toBeInTheDocument();
      expectRenderFixture("empty-subscription-section");
    });

    it("shows the generic empty message on the Subscription tab when it has no students", async () => {
      mockStudentsList({
        subscription: {
          ...paginatedSubscriptionFixture,
          data: [],
          meta: {
            ...paginatedSubscriptionFixture.meta,
            total: 0,
            from: null,
            to: null,
          },
        },
      });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Carlo Mendoza");

      const tabs = screen.getAllByRole("button", { name: /subscription/i });
      const subTab = tabs.find((t) =>
        t.textContent?.match(/^subscription \(/i),
      );
      if (subTab) await user.click(subTab);

      expect(await screen.findByText("No students found.")).toBeInTheDocument();
    });
  });

  describe("failed state", () => {
    it("shows the load-failure message when the students query errors", async () => {
      server.use(
        http.get(`${API}/students`, () =>
          HttpResponse.json({ message: "Server error" } satisfies ApiError, {
            status: 500,
          }),
        ),
      );
      render(<StudentsPage />);
      expect(
        await screen.findByText("Failed to load students. Please try again."),
      ).toBeInTheDocument();
      expectRenderFixture("failed");
    });
  });

  describe("loading.tsx", () => {
    it("renders the route-level loading skeleton without throwing", () => {
      const { container } = render(<Loading />);
      expect(container.querySelectorAll(".animate-pulse").length).toBe(3);
    });
  });

  // ---------------------------------------------------------------------------
  // Requests (design §6.1)
  // ---------------------------------------------------------------------------

  describe("requests", () => {
    it("sends the search box value as the search param on both section queries", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      seen.length = 0;

      await user.type(
        screen.getByRole("textbox", { name: /search students/i }),
        "Mar",
      );

      await waitFor(() => {
        expect(
          seen.some(
            (u) =>
              u.searchParams.get("search") === "Mar" &&
              u.searchParams.get("type") === "subscription",
          ),
        ).toBe(true);
        expect(
          seen.some(
            (u) =>
              u.searchParams.get("search") === "Mar" &&
              u.searchParams.get("type") === "non_subscription",
          ),
        ).toBe(true);
      });
    });

    it("sends the grade filter as the grade param", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      seen.length = 0;

      await user.selectOptions(
        screen.getByRole("combobox", { name: /filter by grade/i }),
        "Grade 3",
      );

      await waitFor(() => {
        expect(
          seen.some((u) => u.searchParams.get("grade") === "Grade 3"),
        ).toBe(true);
      });
    });

    it("sends the status filter as the status param", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      seen.length = 0;

      await user.selectOptions(
        screen.getByRole("combobox", { name: /filter by status/i }),
        "paused",
      );

      await waitFor(() => {
        expect(
          seen.some((u) => u.searchParams.get("status") === "paused"),
        ).toBe(true);
      });
    });

    it("sends month, year and payment-status params on the subscription query only, once the Subscription tab is active", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      const tabs = screen.getAllByRole("button", { name: /subscription/i });
      const subTab = tabs.find((t) =>
        t.textContent?.match(/^subscription \(/i),
      );
      if (subTab) await user.click(subTab);
      seen.length = 0;

      await user.selectOptions(
        screen.getByRole("combobox", { name: /filter by month/i }),
        "july",
      );
      await user.selectOptions(
        screen.getByRole("combobox", { name: /filter by payment status/i }),
        "unpaid",
      );

      await waitFor(() => {
        const subReq = seen
          .filter((u) => u.searchParams.get("type") === "subscription")
          .at(-1);
        expect(subReq?.searchParams.get("month")).toBe("july");
        expect(subReq?.searchParams.get("payment_status")).toBe("unpaid");
      });
    });

    it("always sends page=1 on first load", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      expect(seen.length).toBeGreaterThan(0);
      expect(seen.every((u) => u.searchParams.get("page") === "1")).toBe(true);
    });

    it("requests page 2 when the next-page button is clicked", async () => {
      const twoPageFixture: PaginatedStudents = {
        ...paginatedSubscriptionFixture,
        meta: {
          ...paginatedSubscriptionFixture.meta,
          last_page: 2,
          total: 2,
        },
      };
      const seen: URL[] = [];
      mockStudentsList({
        subscription: twoPageFixture,
        onRequest: (url) => seen.push(url),
      });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      seen.length = 0;

      await user.click(screen.getByRole("button", { name: "Next page" }));

      await waitFor(() => {
        expect(
          seen.some(
            (u) =>
              u.searchParams.get("type") === "subscription" &&
              u.searchParams.get("page") === "2",
          ),
        ).toBe(true);
      });
    });

    it("requests deleted=1 with no type param when Show Deleted is toggled on", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      seen.length = 0;

      await user.click(screen.getByRole("button", { name: /show deleted/i }));

      await waitFor(() => {
        expect(
          seen.some(
            (u) =>
              u.searchParams.get("deleted") === "1" &&
              !u.searchParams.has("type"),
          ),
        ).toBe(true);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // Actions (design §6.1)
  // ---------------------------------------------------------------------------

  describe("status change action", () => {
    it("opens the status dialog, changes the status, saves, and closes", async () => {
      const seen: Array<Record<string, unknown>> = [];
      server.use(
        http.patch(`${API}/students/:id/status`, async ({ request }) => {
          seen.push((await request.json()) as Record<string, unknown>);
          return HttpResponse.json(
            asMutationResponse({
              ...studentFixture,
              enrollment_status: "paused",
            }),
          );
        }),
      );
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Enrolled" })[0]);
      const dialog = screen.getByRole("dialog");
      expect(
        within(dialog).getByText("Change Enrollment Status"),
      ).toBeInTheDocument();
      expectRenderFixture("status-dialog-open");

      await user.click(within(dialog).getByRole("button", { name: "Paused" }));
      await user.click(
        within(dialog).getByRole("button", { name: "Save Status" }),
      );

      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      expect(seen).toEqual([{ enrollment_status: "paused" }]);
    });

    it("shows the optional reason field only for Banned and Unenrolled", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Enrolled" })[0]);
      const dialog = screen.getByRole("dialog");
      expect(
        within(dialog).queryByLabelText(/reason/i),
      ).not.toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: "Banned" }));
      expect(within(dialog).getByLabelText(/reason/i)).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole("button", { name: "Unenrolled" }),
      );
      expect(within(dialog).getByLabelText(/reason/i)).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole("button", { name: "Graduated" }),
      );
      expect(
        within(dialog).queryByLabelText(/reason/i),
      ).not.toBeInTheDocument();
    });

    it("closes the dialog on Cancel without sending a request", async () => {
      let called = false;
      server.use(
        http.patch(`${API}/students/:id/status`, () => {
          called = true;
          return HttpResponse.json(asMutationResponse(studentFixture));
        }),
      );
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Enrolled" })[0]);
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(called).toBe(false);
    });
  });

  describe("wallet top-up action", () => {
    it("submits a top-up, shows the new balance, and omits unset optional fields from the body", async () => {
      const seen: Array<Record<string, unknown>> = [];
      server.use(
        http.post(`${API}/students/:id/wallet/top-up`, async ({ request }) => {
          seen.push((await request.json()) as Record<string, unknown>);
          return HttpResponse.json({
            message: "Wallet topped up successfully.",
            new_balance: 950.0,
          } satisfies { message: string; new_balance: number });
        }),
      );
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Wallet" })[0]);
      const dialog = screen.getByRole("dialog");
      await waitFor(() =>
        expect(document.activeElement).not.toBe(document.body),
      );
      expectRenderFixture("wallet-dialog-open");

      await user.type(within(dialog).getByLabelText(/amount/i), "40");
      await user.click(
        within(dialog).getByRole("button", { name: "Top Up Wallet" }),
      );

      expect(
        await within(dialog).findByText(/wallet topped up/i),
      ).toBeInTheDocument();
      expect(seen).toEqual([{ amount: 40, payment_method: "cash" }]);
    });

    it("re-fires the students list query after a successful top-up", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      seen.length = 0;

      await user.click(screen.getAllByRole("button", { name: "Wallet" })[0]);
      const dialog = screen.getByRole("dialog");
      await waitFor(() =>
        expect(document.activeElement).not.toBe(document.body),
      );
      await user.type(within(dialog).getByLabelText(/amount/i), "40");
      await user.click(
        within(dialog).getByRole("button", { name: "Top Up Wallet" }),
      );
      await within(dialog).findByText(/wallet topped up/i);

      await waitFor(() => expect(seen.length).toBeGreaterThan(0));
    });

    it("closes the dialog on Cancel without sending a request", async () => {
      let called = false;
      server.use(
        http.post(`${API}/students/:id/wallet/top-up`, () => {
          called = true;
          return HttpResponse.json({ message: "ok", new_balance: 0 });
        }),
      );
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Wallet" })[0]);
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(called).toBe(false);
    });
  });

  describe("remove student action", () => {
    it("opens the confirm dialog, removes the student, closes, and refetches the list", async () => {
      let deleteCalled = false;
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      server.use(
        http.delete(`${API}/students/:id`, () => {
          deleteCalled = true;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Remove" })[0]);
      const dialog = screen.getByRole("dialog");
      expect(
        within(dialog).getByText("Remove Maria Santos?"),
      ).toBeInTheDocument();
      expectRenderFixture("remove-dialog-open");
      seen.length = 0;

      await user.click(
        within(dialog).getByRole("button", { name: "Remove Student" }),
      );

      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      expect(deleteCalled).toBe(true);
      await waitFor(() => expect(seen.length).toBeGreaterThan(0));
    });

    it("closes the confirm dialog on Cancel without deleting", async () => {
      let deleteCalled = false;
      server.use(
        http.delete(`${API}/students/:id`, () => {
          deleteCalled = true;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Remove" })[0]);
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(deleteCalled).toBe(false);
    });
  });

  describe("batch QR print action", () => {
    it("calls window.print when Print All is clicked", async () => {
      const printSpy = jest.spyOn(window, "print").mockImplementation(() => {});
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("checkbox")[0]);
      await user.click(screen.getByRole("button", { name: /print qr codes/i }));
      await user.click(screen.getByRole("button", { name: "Print All" }));

      expect(printSpy).toHaveBeenCalledTimes(1);
      printSpy.mockRestore();
    });

    it("fetches a selected student's photo once, not once per card (F-51)", async () => {
      server.use(
        http.get(`${API}/students`, ({ request }) => {
          const url = new URL(request.url);
          const type = url.searchParams.get("type");
          if (type === "non_subscription") {
            return HttpResponse.json(paginatedNonSubFixture);
          }
          return HttpResponse.json({
            ...paginatedSubscriptionFixture,
            data: [
              {
                ...studentFixture,
                has_photo: true,
                photo_url: "https://api.test/students/1/photo",
              },
            ],
          });
        }),
      );
      mockFetchAuthorizedImageUrl.mockResolvedValue("blob:photo");

      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("checkbox")[0]);
      await user.click(screen.getByRole("button", { name: /print qr codes/i }));

      // The preview grid (QrCard) and the hidden print portal (PrintCard) are both
      // mounted at once for the same student; the shared hook should dedupe them.
      await waitFor(() =>
        expect(mockFetchAuthorizedImageUrl).toHaveBeenCalledTimes(1),
      );
      expect(mockFetchAuthorizedImageUrl).toHaveBeenCalledWith(
        "https://api.test/students/1/photo",
      );
    });

    it("closes the batch dialog on Cancel", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("checkbox")[0]);
      await user.click(screen.getByRole("button", { name: /print qr codes/i }));
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("clears the selection and hides the floating bar", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("checkbox")[0]);
      expect(
        screen.getByRole("button", { name: /print qr codes/i }),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /clear selection/i }),
      );

      expect(
        screen.queryByRole("button", { name: /print qr codes/i }),
      ).not.toBeInTheDocument();
    });
  });

  // ---------------------------------------------------------------------------
  // Roles (design §4.7 / Appendix B.3)
  // ---------------------------------------------------------------------------

  describe("payment toggle role gate", () => {
    it.each([["admin"], ["manager"]])(
      "fires the toggle request for %s",
      async (role) => {
        let toggleCalled = false;
        setRoles([role]);
        server.use(
          http.patch(`${API}/students/:studentId/payments/:paymentId`, () => {
            toggleCalled = true;
            return HttpResponse.json({
              id: 1,
              year: 2025,
              status: "paid",
              recorded_at: null,
            });
          }),
        );
        const user = userEvent.setup();
        render(<StudentsPage />);
        await screen.findByText("Maria Santos");

        await user.click(screen.getByRole("button", { name: /jun.*25/i }));
        await waitFor(() => expect(toggleCalled).toBe(true));
      },
    );

    it.each([["supervisor"], ["cashier"]])(
      "disables the badge and sends no request for %s",
      async (role) => {
        let toggleCalled = false;
        setRoles([role]);
        server.use(
          http.patch(`${API}/students/:studentId/payments/:paymentId`, () => {
            toggleCalled = true;
            return HttpResponse.json({});
          }),
        );
        const user = userEvent.setup();
        render(<StudentsPage />);
        await screen.findByText("Maria Santos");

        const badge = screen.getByRole("button", { name: /jun.*25/i });
        expect(badge).toBeDisabled();
        await user.click(badge);
        expect(toggleCalled).toBe(false);
      },
    );
  });

  // ---------------------------------------------------------------------------
  // Enum values (design §6.1, H28) — backend EnrollmentStatus has 5 values
  // ---------------------------------------------------------------------------

  describe("enrollment status enum", () => {
    it.each([
      ["enrolled", "Enrolled"],
      ["paused", "Paused"],
      ["unenrolled", "Unenrolled"],
      ["banned", "Banned"],
      ["graduated", "Graduated"],
    ] as const)("renders the %s status badge as %s", async (status, label) => {
      mockStudentsList({
        subscription: {
          ...paginatedSubscriptionFixture,
          data: [{ ...studentFixture, enrollment_status: status }],
        },
        nonSubscription: {
          ...paginatedNonSubFixture,
          data: [],
          meta: { ...paginatedNonSubFixture.meta, total: 0 },
        },
      });
      render(<StudentsPage />);
      expect(
        await screen.findByRole("button", { name: label }),
      ).toBeInTheDocument();
    });

    it("shows a neutral badge instead of crashing for a status the frontend doesn't recognize (F-56)", async () => {
      mockStudentsList({
        subscription: {
          ...paginatedSubscriptionFixture,
          data: [
            {
              ...studentFixture,
              enrollment_status:
                "archived" as unknown as Student["enrollment_status"],
            },
          ],
        },
        nonSubscription: {
          ...paginatedNonSubFixture,
          data: [],
          meta: { ...paginatedNonSubFixture.meta, total: 0 },
        },
      });
      render(<StudentsPage />);

      expect(await screen.findByText("Maria Santos")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Unknown" }),
      ).toBeInTheDocument();
    });

    it("lists every backend enrollment status as a picker option", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getAllByRole("button", { name: "Enrolled" })[0]);
      const dialog = screen.getByRole("dialog");
      for (const label of [
        "Enrolled",
        "Paused",
        "Unenrolled",
        "Banned",
        "Graduated",
      ]) {
        expect(
          within(dialog).getByRole("button", { name: label }),
        ).toBeInTheDocument();
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Deleted students view (task-specific scope)
  // ---------------------------------------------------------------------------

  describe("deleted students view", () => {
    const deletedStudent: Student = {
      ...studentFixture,
      id: 99,
      full_name: "Removed Kid",
      first_name: "Removed",
      deleted_at: "2026-07-01 04:00:00",
    };

    function asRestoreResponse(
      student: Student,
    ): Omit<
      Student,
      "contacts" | "deleted_at" | "monthly_payments" | "wallet_balance"
    > {
      const clone: Partial<Student> = { ...asMutationResponse(student) };
      delete clone.deleted_at;
      return clone as Omit<
        Student,
        "contacts" | "deleted_at" | "monthly_payments" | "wallet_balance"
      >;
    }

    it("shows the deleted list, hides the type tabs, and restores a student", async () => {
      let restoreCalled = false;
      const seen: URL[] = [];
      mockStudentsList({
        deleted: {
          ...paginatedStudentsFixture,
          data: [deletedStudent],
          meta: { ...paginatedStudentsFixture.meta, total: 1 },
        },
        onRequest: (url) => seen.push(url),
      });
      server.use(
        http.post(`${API}/students/:id/restore`, () => {
          restoreCalled = true;
          return HttpResponse.json(asRestoreResponse(deletedStudent));
        }),
      );
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");

      await user.click(screen.getByRole("button", { name: /show deleted/i }));
      expect(await screen.findByText("Removed Kid")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /^all$/i }),
      ).not.toBeInTheDocument();
      expectRenderFixture("deleted-view-loaded");

      await user.click(screen.getByRole("button", { name: "Restore" }));
      expect(
        (await screen.findAllByText("Student restored."))[0],
      ).toBeInTheDocument();
      expect(restoreCalled).toBe(true);
    });

    it("shows the empty-deleted message when there are no removed students", async () => {
      mockStudentsList({
        deleted: {
          ...paginatedStudentsFixture,
          data: [],
          meta: {
            ...paginatedStudentsFixture.meta,
            total: 0,
            from: null,
            to: null,
          },
        },
      });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      await user.click(screen.getByRole("button", { name: /show deleted/i }));

      expect(
        await screen.findByText("No removed students found."),
      ).toBeInTheDocument();
      expectRenderFixture("deleted-view-empty");
    });

    it("filters the deleted list by search, with no status filter shown", async () => {
      const seen: URL[] = [];
      mockStudentsList({ onRequest: (url) => seen.push(url) });
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      await user.click(screen.getByRole("button", { name: /show deleted/i }));
      await screen.findByText("No removed students found.");

      expect(
        screen.queryByRole("combobox", { name: /filter by status/i }),
      ).not.toBeInTheDocument();

      seen.length = 0;
      await user.type(
        screen.getByRole("textbox", { name: /search students/i }),
        "Kid",
      );

      await waitFor(() => {
        expect(
          seen.some(
            (u) =>
              u.searchParams.get("deleted") === "1" &&
              u.searchParams.get("search") === "Kid",
          ),
        ).toBe(true);
      });
    });

    it("Hide Deleted switches back to the normal view", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      await user.click(screen.getByRole("button", { name: /show deleted/i }));
      await user.click(screen.getByRole("button", { name: /hide deleted/i }));

      expect(await screen.findByText("Maria Santos")).toBeInTheDocument();
    });
  });

  // ---------------------------------------------------------------------------
  // Clock-dependent UI (H10)
  // ---------------------------------------------------------------------------

  describe("year filter range (H10)", () => {
    it("lists five years centered two years back from the pinned clock", async () => {
      jest.useFakeTimers({
        now: new Date("2026-08-15T04:00:00Z"),
        doNotFake: DO_NOT_FAKE,
      });
      try {
        const user = userEvent.setup();
        render(<StudentsPage />);
        await screen.findByText("Maria Santos");

        const tabs = screen.getAllByRole("button", { name: /subscription/i });
        const subTab = tabs.find((t) =>
          t.textContent?.match(/^subscription \(/i),
        );
        if (subTab) await user.click(subTab);

        const yearSelect = screen.getByRole("combobox", {
          name: /filter by year/i,
        });
        const options = within(yearSelect)
          .getAllByRole("option")
          .map((o) => o.textContent);
        expect(options).toEqual([
          "All Years",
          "2024",
          "2025",
          "2026",
          "2027",
          "2028",
        ]);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Render fixtures — remaining settled states not already captured above
  // ---------------------------------------------------------------------------

  describe("render fixtures — settled states", () => {
    it("captures the loaded All-tab view", async () => {
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      await screen.findByText("Carlo Mendoza");
      expectRenderFixture("loaded-all-tab");
    });

    it("captures the batch QR dialog open state", async () => {
      const user = userEvent.setup();
      render(<StudentsPage />);
      await screen.findByText("Maria Santos");
      await user.click(screen.getAllByRole("checkbox")[0]);
      await user.click(screen.getByRole("button", { name: /print qr codes/i }));
      expectRenderFixture("batch-qr-dialog-open");
    });
  });
});
