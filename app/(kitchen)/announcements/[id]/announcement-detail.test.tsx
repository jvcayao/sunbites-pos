import { Suspense } from "react";
import { http, HttpResponse } from "msw";

import { act, render, screen } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { server } from "@/__tests__/mocks/server";

import { AnnouncementDetailScreen } from "./_components/announcement-detail-screen";

import type { AnnouncementDetail } from "@/types/announcement";

const API = "http://localhost:8000";

/**
 * This file characterizes AnnouncementDetailPage before refactor (design
 * §6.1). No client-side role check exists in this file at all — confirmed
 * by reading the whole file: no useAuthStore import, no role/can() check
 * anywhere. Reachability is gated only by the backend route (confirmed
 * directly in ~/sunbites-api/routes/kitchen-api.php lines 242-245:
 * GET /announcements/{announcement} is role:admin|manager|supervisor, the
 * same gate as the list page).
 *
 * `use(params)` always suspends on its first pass, because a freshly
 * created Promise can't be synchronously known-settled during that render.
 * Production gets a Suspense boundary for free from the route's
 * `loading.tsx`; RTL does not, so the test supplies one (same pattern as
 * app/(kitchen)/reminders/[parentId]/page.test.tsx). Wrapping the initial
 * mount in an async `act()` lets the already-resolved params promise's
 * microtask settle and the Suspense retry commit before any assertion runs.
 */
async function renderWithId(id: string) {
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <Suspense fallback={<div data-testid="suspense-fallback" />}>
        <AnnouncementDetailScreen id={id} />
      </Suspense>,
    );
  });
  return utils;
}

const parentsDetail: AnnouncementDetail = {
  id: 1,
  title: "Canteen Closed Friday",
  message:
    "The canteen will be closed on Friday for maintenance.\nPlease plan accordingly.",
  sender_name: "Admin User",
  recipient_type: "parents",
  recipient_count: 2,
  created_at: "2026-08-10T04:00:00.000000Z",
  recipients: [
    {
      id: "1",
      name: "Maria Dela Cruz",
      read_at: "2026-08-10T05:30:00.000000Z",
    },
    { id: "2", name: "Juan Santos", read_at: null },
  ],
};

const staffDetailNoRecipients: AnnouncementDetail = {
  id: 2,
  title: null,
  message: "New menu items this week.",
  sender_name: "Manager",
  recipient_type: "staff",
  recipient_count: 0,
  created_at: "2026-08-12T04:00:00.000000Z",
  recipients: [],
};

function mockShow(id: number, response: AnnouncementDetail | number) {
  server.use(
    http.get(`${API}/announcements/${id}`, () =>
      typeof response === "number"
        ? HttpResponse.json({ message: "Not found." }, { status: response })
        : HttpResponse.json({ data: response }),
    ),
  );
}

function neverResolves() {
  return new Promise<never>(() => {});
}

describe("AnnouncementDetailPage: states", () => {
  it("shows skeleton placeholders while loading", async () => {
    server.use(http.get(`${API}/announcements/1`, neverResolves));
    await renderWithId("1");

    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText("Failed to load announcement."),
    ).not.toBeInTheDocument();
    expectRenderFixture("loading");
  });

  it("shows a flat error message and a back link when the request fails", async () => {
    mockShow(1, 404);
    await renderWithId("1");

    expect(
      await screen.findByText("Failed to load announcement."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to Announcements" }),
    ).toHaveAttribute("href", "/announcements");
    expectRenderFixture("error");
  });

  it("shows the same error message when the response has no data (announcement undefined)", async () => {
    server.use(
      http.get(`${API}/announcements/1`, () =>
        HttpResponse.json({ data: null }),
      ),
    );
    await renderWithId("1");

    expect(
      await screen.findByText("Failed to load announcement."),
    ).toBeInTheDocument();
  });

  it("shows the full announcement when loaded", async () => {
    mockShow(1, parentsDetail);
    await renderWithId("1");

    expect(
      await screen.findByRole("heading", { name: "Canteen Closed Friday" }),
    ).toBeInTheDocument();
    expectRenderFixture("loaded-parents-with-recipients");
  });
});

describe("AnnouncementDetailPage: content", () => {
  it("shows the message body with line breaks preserved", async () => {
    mockShow(1, parentsDetail);
    await renderWithId("1");

    await screen.findByRole("heading", { name: "Canteen Closed Friday" });
    expect(
      screen.getByText(
        (_, element) =>
          element?.textContent ===
          "The canteen will be closed on Friday for maintenance.\nPlease plan accordingly.",
      ),
    ).toBeInTheDocument();
  });

  it("shows the sender name and the formatted sent date (en-PH long form)", async () => {
    mockShow(1, parentsDetail);
    await renderWithId("1");

    await screen.findByRole("heading", { name: "Canteen Closed Friday" });
    // Mirrors the component's own formatting (page.tsx: toLocaleDateString
    // "en-PH" with year/month/day/hour/minute) instead of a hardcoded
    // string, so the expectation tracks whichever clock/time zone is
    // active (H10) rather than assuming Manila.
    const expectedDate = new Date(parentsDetail.created_at).toLocaleDateString(
      "en-PH",
      {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      },
    );
    expect(
      screen.getByText(
        (_, element) =>
          element?.textContent === `Sent by Admin User · ${expectedDate}`,
      ),
    ).toBeInTheDocument();
  });

  it("shows 'Announcement' as the title fallback when title is null", async () => {
    mockShow(2, staffDetailNoRecipients);
    await renderWithId("2");

    expect(
      await screen.findByRole("heading", { name: "Announcement" }),
    ).toBeInTheDocument();
  });

  it("shows the Parents recipient label and sent count", async () => {
    mockShow(1, parentsDetail);
    await renderWithId("1");

    await screen.findByRole("heading", { name: "Canteen Closed Friday" });
    expect(screen.getByText("To: Parents · 2 sent")).toBeInTheDocument();
  });

  it("shows the Staff recipient label for a staff-type announcement", async () => {
    mockShow(2, staffDetailNoRecipients);
    await renderWithId("2");

    await screen.findByRole("heading", { name: "Announcement" });
    expect(screen.getByText("To: Staff · 0 sent")).toBeInTheDocument();
  });

  it("shows the delivery report read/total count and a per-recipient table", async () => {
    mockShow(1, parentsDetail);
    await renderWithId("1");

    await screen.findByRole("heading", { name: "Canteen Closed Friday" });
    expect(screen.getByText("1 read / 2 total")).toBeInTheDocument();

    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3); // header + 2 recipients

    const mariaRow = screen.getByText("Maria Dela Cruz").closest("tr")!;
    expect(mariaRow.textContent).toContain("Read ✓");

    const juanRow = screen.getByText("Juan Santos").closest("tr")!;
    expect(juanRow.textContent).toContain("Unread");
    expect(juanRow.textContent).toContain("—");
    expectRenderFixture("delivery-report-mixed-read-state");
  });

  it("shows 'No recipients recorded.' instead of a table when the recipient list is empty", async () => {
    mockShow(2, staffDetailNoRecipients);
    await renderWithId("2");

    await screen.findByRole("heading", { name: "Announcement" });
    expect(screen.getByText("No recipients recorded.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expectRenderFixture("no-recipients-recorded");
  });
});
