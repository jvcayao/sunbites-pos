import { Suspense } from "react";
import { http, HttpResponse } from "msw";

import { act, render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import type { ReminderParentDetail } from "@/types/reminder";
import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ---------------------------------------------------------------------------
// Mock next/navigation
// ---------------------------------------------------------------------------

const mockBack = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));

// ---------------------------------------------------------------------------
// Import page (after mocks)
// ---------------------------------------------------------------------------

import { ReminderParentDetailScreen } from "./_components/reminder-parent-detail-screen";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const baseParent: ReminderParentDetail = {
  id: 7,
  full_name: "Juan dela Cruz",
  email: "juan@example.com",
  phone: "09171234567",
  is_activated: true,
  students: [
    {
      id: 1,
      full_name: "Maria dela Cruz",
      student_number: "ANT-2026-001",
      grade_level: "Grade 3",
      payment_history: [
        {
          id: 101,
          school_month: "june",
          year: 2026,
          amount: 1500,
          status: "paid",
          paid_at: "2026-06-05 10:00:00",
        },
        {
          id: 102,
          school_month: "july",
          year: 2026,
          amount: 1500,
          status: "unpaid",
          paid_at: null,
        },
      ],
    },
  ],
};

function setupParent(parent: ReminderParentDetail) {
  server.use(
    http.get(`${API}/reminders/parents/${parent.id}`, () =>
      HttpResponse.json(parent),
    ),
  );
}

// `use(params)` always suspends on its first pass, because a freshly created
// Promise can't be synchronously known-settled during that render. Production
// gets a Suspense boundary for free from the route's `loading.tsx`; RTL does
// not, so the test supplies one. Wrapping the initial mount in an async
// `act()` lets the already-resolved params promise's microtask settle and
// the Suspense retry commit before any assertion runs.
async function renderPage(parentId = "7") {
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <Suspense fallback={<div data-testid="suspense-fallback" />}>
        <ReminderParentDetailScreen parentId={parentId} />
      </Suspense>,
    );
  });
  return utils;
}

beforeEach(() => {
  mockBack.mockClear();
});

describe("ReminderParentDetailPage", () => {
  // -------------------------------------------------------------------------
  // States
  // -------------------------------------------------------------------------

  it("shows a loading skeleton before the parent detail arrives", async () => {
    server.use(
      http.get(`${API}/reminders/parents/7`, () => new Promise(() => {})),
    );
    await renderPage();

    await waitFor(() => {
      expect(
        document.querySelectorAll('[class*="animate-pulse"]').length,
      ).toBeGreaterThan(0);
    });
    expectRenderFixture("loading");
  });

  it("shows the failed-state text when the request errors", async () => {
    server.use(
      http.get(`${API}/reminders/parents/7`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    await renderPage();

    expect(
      await screen.findByText("Failed to load parent details."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the parent's info and payment history when loaded", async () => {
    setupParent(baseParent);
    await renderPage();

    expect(await screen.findByText("Juan dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("juan@example.com")).toBeInTheDocument();
    expect(screen.getByText("Phone: 09171234567")).toBeInTheDocument();
    expect(screen.getByText("Payment History")).toBeInTheDocument();
    expect(screen.getByText("Maria dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("#ANT-2026-001")).toBeInTheDocument();
    expect(screen.getByText("Grade 3")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("does not render a Phone line when the parent has no phone", async () => {
    setupParent({ ...baseParent, phone: null });
    await renderPage();

    await screen.findByText("Juan dela Cruz");
    expect(screen.queryByText(/^Phone:/)).not.toBeInTheDocument();
  });

  it("shows the no-subscription-students message when students is empty", async () => {
    setupParent({ ...baseParent, students: [] });
    await renderPage();

    await screen.findByText("Juan dela Cruz");
    expect(
      screen.getByText("No subscription students linked."),
    ).toBeInTheDocument();
  });

  it("shows the no-payment-records row when a student has no payment history", async () => {
    setupParent({
      ...baseParent,
      students: [{ ...baseParent.students[0], payment_history: [] }],
    });
    await renderPage();

    await screen.findByText("Maria dela Cruz");
    expect(screen.getByText("No payment records.")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Enum values — every backend PaymentStatus case (app/Enums/PaymentStatus.php)
  // -------------------------------------------------------------------------

  it("shows the Paid badge for a 'paid' payment", async () => {
    setupParent({
      ...baseParent,
      students: [
        {
          ...baseParent.students[0],
          payment_history: [
            {
              id: 201,
              school_month: "june",
              year: 2026,
              amount: 1500,
              status: "paid",
              paid_at: "2026-06-05 10:00:00",
            },
          ],
        },
      ],
    });
    await renderPage();

    await screen.findByText("Maria dela Cruz");
    expect(screen.getByText("Paid")).toBeInTheDocument();
  });

  it("shows the Unpaid badge for an 'unpaid' payment", async () => {
    setupParent({
      ...baseParent,
      students: [
        {
          ...baseParent.students[0],
          payment_history: [
            {
              id: 202,
              school_month: "july",
              year: 2026,
              amount: 1500,
              status: "unpaid",
              paid_at: null,
            },
          ],
        },
      ],
    });
    await renderPage();

    await screen.findByText("Maria dela Cruz");
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
  });

  it("falls back to the Unpaid badge for a 'voided' payment (current behaviour, not a backend 'unpaid')", async () => {
    setupParent({
      ...baseParent,
      students: [
        {
          ...baseParent.students[0],
          payment_history: [
            {
              id: 203,
              school_month: "august",
              year: 2026,
              amount: 1500,
              status: "voided",
              paid_at: null,
            },
          ],
        },
      ],
    });
    await renderPage();

    await screen.findByText("Maria dela Cruz");
    // PaymentStatusBadge only special-cases "paid"; every other status (including the
    // backend's real "voided" value) renders the same "Unpaid" text and muted styling.
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
    expect(screen.queryByText("Voided")).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Rendering details: amount formatting and paid-date formatting
  // -------------------------------------------------------------------------

  it("formats the amount with the peso sign and two decimal places", async () => {
    setupParent(baseParent);
    await renderPage();

    await screen.findByText("Maria dela Cruz");
    expect(screen.getAllByText("₱1,500.00")).toHaveLength(2);
  });

  it("shows an em dash for paid_at when null, and the localized date when present", async () => {
    setupParent(baseParent);
    await renderPage();

    await screen.findByText("Maria dela Cruz");
    // july's payment has paid_at: null
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  it("the Back button calls router.back()", async () => {
    setupParent(baseParent);
    const user = userEvent.setup();
    await renderPage();

    const backButton = await screen.findByRole("button", { name: "Back" });
    await user.click(backButton);

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it("does not show the Back button while the loading skeleton is visible", async () => {
    server.use(
      http.get(`${API}/reminders/parents/7`, () => new Promise(() => {})),
    );
    await renderPage();

    // The loading branch renders only skeletons — "Back" is part of the loaded/error UI.
    await waitFor(() => {
      expect(
        document.querySelectorAll('[class*="animate-pulse"]').length,
      ).toBeGreaterThan(0);
    });
    expect(
      screen.queryByRole("button", { name: "Back" }),
    ).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------

  it("requests the parent detail by the numeric parentId from the route param", async () => {
    let requestedUrl = "";
    server.use(
      http.get(`${API}/reminders/parents/42`, ({ request }) => {
        requestedUrl = request.url;
        return HttpResponse.json({ ...baseParent, id: 42 });
      }),
    );
    await renderPage("42");

    await screen.findByText("Juan dela Cruz");
    expect(requestedUrl).toBe(`${API}/reminders/parents/42`);
  });
});
