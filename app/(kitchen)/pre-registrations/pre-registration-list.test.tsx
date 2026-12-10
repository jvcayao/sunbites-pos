import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import React from "react";

import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";

import PreRegistrationsPage from "./page";
import PreRegistrationsLoading from "./loading";

import type {
  PaginatedPreRegistrations,
  PreRegistrationSummary,
} from "@/types/pre-registration";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  usePathname: () => "/pre-registrations",
  useParams: () => ({}),
}));

jest.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select
      aria-label="Enrollment type filter"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      {children}
    </select>
  ),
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
}));

function row(overrides: Partial<PreRegistrationSummary> = {}) {
  return {
    id: 1,
    student_name: "Juan Dela Cruz",
    enrollment_type: "subscription",
    status: "pending",
    submitted_at: "2026-08-01T04:00:00.000000Z",
    expires_at: "2026-08-15T04:00:00.000000Z",
    contact_name: "Maria Dela Cruz",
    ...overrides,
  } satisfies PreRegistrationSummary;
}

function paginated(
  data: PreRegistrationSummary[],
  meta: Partial<PaginatedPreRegistrations["meta"]> = {},
): PaginatedPreRegistrations {
  return {
    data,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: data.length,
      ...meta,
    },
  };
}

function serveList(
  body: PaginatedPreRegistrations,
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/pre-registrations`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json(body satisfies PaginatedPreRegistrations);
    }),
  );
}

describe("PreRegistrationsPage", () => {
  beforeEach(() => {
    mockPush.mockClear();
    serveList(paginated([row()]));
  });

  // ---------------------------------------------------------------------
  // States
  // ---------------------------------------------------------------------

  it("renders app/(kitchen)/pre-registrations/loading.tsx without throwing", () => {
    expect(() => render(<PreRegistrationsLoading />)).not.toThrow();
  });

  it("shows skeleton rows while loading", async () => {
    server.use(
      http.get(
        `${API}/pre-registrations`,
        () => new Promise(() => {}), // never resolves
      ),
    );
    render(<PreRegistrationsPage />);

    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
    expectRenderFixture("loading");
  });

  it("shows the empty message for the active status when no rows are returned", async () => {
    serveList(paginated([]));
    render(<PreRegistrationsPage />);

    expect(
      await screen.findByText("No pending pre-registrations found."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows an error message when the API fails", async () => {
    server.use(
      http.get(`${API}/pre-registrations`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );
    render(<PreRegistrationsPage />);

    expect(
      await screen.findByText(
        "Failed to load pre-registrations. Please try again.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders a loaded row with student, contact, type, status, submitted and expires columns", async () => {
    render(<PreRegistrationsPage />);

    expect(await screen.findByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("Maria Dela Cruz")).toBeInTheDocument();
    expect(
      screen.getByRole("cell", { name: "Subscription" }),
    ).toBeInTheDocument();
    expect(screen.getByText("pending")).toBeInTheDocument();
    expect(screen.getByText("Aug 1, 2026")).toBeInTheDocument();
    expect(screen.getByText("Aug 15, 2026")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("shows an em dash when a row has no contact name", async () => {
    serveList(paginated([row({ contact_name: null })]));
    render(<PreRegistrationsPage />);

    await screen.findByText("Juan Dela Cruz");
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("shows Non-Subscription for a non-subscription row", async () => {
    serveList(paginated([row({ enrollment_type: "non_subscription" })]));
    render(<PreRegistrationsPage />);

    expect(
      await screen.findByRole("cell", { name: "Non-Subscription" }),
    ).toBeInTheDocument();
  });

  // ---------------------------------------------------------------------
  // Requests
  // ---------------------------------------------------------------------

  it("requests GET /pre-registrations with only status=pending and page=1 by default", async () => {
    const captured: { url: URL | null } = { url: null };
    serveList(paginated([row()]), (url) => {
      captured.url = url;
    });

    render(<PreRegistrationsPage />);
    await screen.findByText("Juan Dela Cruz");

    expect(captured.url).not.toBeNull();
    const params = captured.url!.searchParams;
    expect(params.get("status")).toBe("pending");
    expect(params.get("page")).toBe("1");
    expect(params.has("enrollment_type")).toBe(false);
    expect(params.has("search")).toBe(false);
    expect(params.has("date_from")).toBe(false);
    expect(params.has("date_to")).toBe(false);
  });

  it("sends the search term and resets to page 1", async () => {
    const captured: { url: URL | null } = { url: null };
    serveList(paginated([row()]), (url) => {
      captured.url = url;
    });
    const user = userEvent.setup();
    render(<PreRegistrationsPage />);
    await screen.findByText("Juan Dela Cruz");

    await user.type(screen.getByLabelText("Search pre-registrations"), "Juan");

    await waitFor(() =>
      expect(captured.url?.searchParams.get("search")).toBe("Juan"),
    );
    expect(captured.url?.searchParams.get("page")).toBe("1");
  });

  it("debounces the search so each keystroke doesn't fire its own request (F-53)", async () => {
    let requestCount = 0;
    const captured: { url: URL | null } = { url: null };
    serveList(paginated([row()]), (url) => {
      requestCount += 1;
      captured.url = url;
    });
    const user = userEvent.setup();
    render(<PreRegistrationsPage />);
    await screen.findByText("Juan Dela Cruz");
    const requestsBeforeTyping = requestCount;

    await user.type(screen.getByLabelText("Search pre-registrations"), "Juan");

    await waitFor(() =>
      expect(captured.url?.searchParams.get("search")).toBe("Juan"),
    );
    expect(requestCount).toBe(requestsBeforeTyping + 1);
  });

  it("sends enrollment_type when a specific type is selected, and omits it for All Types", async () => {
    const captured: { url: URL | null } = { url: null };
    serveList(paginated([row()]), (url) => {
      captured.url = url;
    });
    const user = userEvent.setup();
    render(<PreRegistrationsPage />);
    await screen.findByText("Juan Dela Cruz");

    await user.selectOptions(
      screen.getByLabelText("Enrollment type filter"),
      "subscription",
    );
    await waitFor(() =>
      expect(captured.url?.searchParams.get("enrollment_type")).toBe(
        "subscription",
      ),
    );

    await user.selectOptions(
      screen.getByLabelText("Enrollment type filter"),
      "all",
    );
    await waitFor(() =>
      expect(captured.url?.searchParams.has("enrollment_type")).toBe(false),
    );
  });

  it("sends page 2 after clicking Next, and page 1 again after Previous", async () => {
    const captured: { url: URL | null } = { url: null };
    serveList(
      paginated([row()], { current_page: 1, last_page: 2, total: 2 }),
      (url) => {
        captured.url = url;
      },
    );
    const user = userEvent.setup();
    render(<PreRegistrationsPage />);
    await screen.findByText("Juan Dela Cruz");

    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();

    serveList(
      paginated([row({ id: 2 })], {
        current_page: 2,
        last_page: 2,
        total: 2,
      }),
      (url) => {
        captured.url = url;
      },
    );
    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() =>
      expect(captured.url?.searchParams.get("page")).toBe("2"),
    );
    expect(
      await screen.findByRole("button", { name: "Next page" }),
    ).toBeDisabled();

    serveList(
      paginated([row()], { current_page: 1, last_page: 2, total: 2 }),
      (url) => {
        captured.url = url;
      },
    );
    await user.click(screen.getByRole("button", { name: "Previous page" }));
    await waitFor(() =>
      expect(captured.url?.searchParams.get("page")).toBe("1"),
    );
  });

  it("hides pagination controls when there is only one page", async () => {
    render(<PreRegistrationsPage />);
    await screen.findByText("Juan Dela Cruz");

    expect(
      screen.queryByRole("button", { name: "Next page" }),
    ).not.toBeInTheDocument();
  });

  // ---------------------------------------------------------------------
  // Date presets (H10: fixed clock, noon UTC = 2026-08-15 is a Saturday in Manila)
  // ---------------------------------------------------------------------

  describe("date presets", () => {
    const ORIGINAL_TZ = process.env.TZ;

    beforeEach(() => {
      process.env.TZ = "Asia/Manila";
      jest.useFakeTimers({
        now: new Date("2026-08-15T04:00:00Z"),
        doNotFake: DO_NOT_FAKE,
      });
    });

    afterEach(() => {
      jest.useRealTimers();
      process.env.TZ = ORIGINAL_TZ;
    });

    it("sends date_from=date_to=today for the Today preset", async () => {
      const captured: { url: URL | null } = { url: null };
      serveList(paginated([row()]), (url) => {
        captured.url = url;
      });
      const user = userEvent.setup();
      render(<PreRegistrationsPage />);
      await screen.findByText("Juan Dela Cruz");

      await user.click(screen.getByRole("button", { name: "Today" }));
      await waitFor(() =>
        expect(captured.url?.searchParams.get("date_from")).toBe("2026-08-15"),
      );
      expect(captured.url?.searchParams.get("date_to")).toBe("2026-08-15");
    });

    it("sends the Monday-to-today range for This Week", async () => {
      const captured: { url: URL | null } = { url: null };
      serveList(paginated([row()]), (url) => {
        captured.url = url;
      });
      const user = userEvent.setup();
      render(<PreRegistrationsPage />);
      await screen.findByText("Juan Dela Cruz");

      await user.click(screen.getByRole("button", { name: "This Week" }));
      await waitFor(() =>
        expect(captured.url?.searchParams.get("date_from")).toBe("2026-08-10"),
      );
      expect(captured.url?.searchParams.get("date_to")).toBe("2026-08-15");
    });

    it("sends the 1st-of-month-to-today range for This Month", async () => {
      const captured: { url: URL | null } = { url: null };
      serveList(paginated([row()]), (url) => {
        captured.url = url;
      });
      const user = userEvent.setup();
      render(<PreRegistrationsPage />);
      await screen.findByText("Juan Dela Cruz");

      await user.click(screen.getByRole("button", { name: "This Month" }));
      await waitFor(() =>
        expect(captured.url?.searchParams.get("date_from")).toBe("2026-08-01"),
      );
      expect(captured.url?.searchParams.get("date_to")).toBe("2026-08-15");
    });

    it("sends the full previous calendar month for Last Month", async () => {
      const captured: { url: URL | null } = { url: null };
      serveList(paginated([row()]), (url) => {
        captured.url = url;
      });
      const user = userEvent.setup();
      render(<PreRegistrationsPage />);
      await screen.findByText("Juan Dela Cruz");

      await user.click(screen.getByRole("button", { name: "Last Month" }));
      await waitFor(() =>
        expect(captured.url?.searchParams.get("date_from")).toBe("2026-07-01"),
      );
      expect(captured.url?.searchParams.get("date_to")).toBe("2026-07-31");
    });

    it("clears the date range when the active preset is clicked again", async () => {
      const captured: { url: URL | null } = { url: null };
      serveList(paginated([row()]), (url) => {
        captured.url = url;
      });
      const user = userEvent.setup();
      render(<PreRegistrationsPage />);
      await screen.findByText("Juan Dela Cruz");

      await user.click(screen.getByRole("button", { name: "Today" }));
      await waitFor(() =>
        expect(captured.url?.searchParams.has("date_from")).toBe(true),
      );

      await user.click(screen.getByRole("button", { name: "Today" }));
      await waitFor(() =>
        expect(captured.url?.searchParams.has("date_from")).toBe(false),
      );
    });

    it("shows From/To date inputs for Custom Range and sends the typed values", async () => {
      const captured: { url: URL | null } = { url: null };
      serveList(paginated([row()]), (url) => {
        captured.url = url;
      });
      const user = userEvent.setup();
      render(<PreRegistrationsPage />);
      await screen.findByText("Juan Dela Cruz");

      await user.click(screen.getByRole("button", { name: "Custom Range" }));
      expect(screen.getByLabelText("From date")).toBeInTheDocument();
      expectRenderFixture("custom-range-open");

      fireEvent.change(screen.getByLabelText("From date"), {
        target: { value: "2026-01-01" },
      });
      fireEvent.change(screen.getByLabelText("To date"), {
        target: { value: "2026-01-31" },
      });

      await waitFor(() =>
        expect(captured.url?.searchParams.get("date_from")).toBe("2026-01-01"),
      );
      expect(captured.url?.searchParams.get("date_to")).toBe("2026-01-31");
    });
  });

  // ---------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------

  it("navigates to the detail page when a row is clicked", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationsPage />);

    await user.click(await screen.findByText("Juan Dela Cruz"));
    expect(mockPush).toHaveBeenCalledWith("/pre-registrations/1");
  });

  // ---------------------------------------------------------------------
  // Enum values (H28): every PreRegistrationStatus value
  // ---------------------------------------------------------------------

  describe.each([
    ["pending", "Pending"],
    ["approved", "Approved"],
    ["rejected", "Rejected"],
    ["expired", "Expired"],
  ] as const)("status pill %s", (statusValue, label) => {
    it(`requests status=${statusValue} and renders the badge for that status`, async () => {
      const captured: { url: URL | null } = { url: null };
      serveList(paginated([row({ status: statusValue })]), (url) => {
        captured.url = url;
      });
      const user = userEvent.setup();
      render(<PreRegistrationsPage />);
      await screen.findByText("Juan Dela Cruz");

      await user.click(screen.getByRole("button", { name: label }));
      await waitFor(() =>
        expect(captured.url?.searchParams.get("status")).toBe(statusValue),
      );
      expect(await screen.findByText(statusValue)).toBeInTheDocument();
    });
  });
});
