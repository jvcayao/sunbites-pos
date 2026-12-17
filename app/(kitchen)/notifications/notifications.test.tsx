import { http, HttpResponse } from "msw";

import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import NotificationsPage from "./page";

import type {
  StaffNotification,
  StaffNotificationListResponse,
  StaffUnreadCountResponse,
} from "@/types/staff-notification";
import type { ApiError } from "@/types/auth";

const API = "http://localhost:8000";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockAuthState = {
  user: { id: 1, name: "Admin" },
  token: null,
  activeBranch: null,
};
jest.mock("@/lib/store/auth", () => ({
  useAuthStore: Object.assign(
    (sel: (s: typeof mockAuthState) => unknown) => sel(mockAuthState),
    {
      getState: () => mockAuthState,
    },
  ),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

// Microsecond precision, matching the backend's response format (string:iso8601_micro).
function microsecondsAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000)
    .toISOString()
    .replace("Z", "000Z");
}

const announcementFixture: Extract<
  StaffNotification,
  { type: "App\\Notifications\\AnnouncementNotification" }
> = {
  id: "notif-a1",
  type: "App\\Notifications\\AnnouncementNotification",
  data: {
    announcement_id: 3,
    title: "Canteen closure Friday",
    message: "Canteen will be closed on Friday for maintenance.",
    sender_name: "Admin User",
    sent_at: microsecondsAgo(5),
  },
  read_at: null,
  created_at: microsecondsAgo(5),
};

const preRegFixture: Extract<
  StaffNotification,
  { type: "App\\Notifications\\PreRegistrationNotification" }
> = {
  id: "notif-p1",
  type: "App\\Notifications\\PreRegistrationNotification",
  data: {
    pre_registration_id: 12,
    student_name: "Jose Reyes",
    branch_name: "Iloilo Branch",
    enrollment_type: "subscription",
    submitted_at: microsecondsAgo(15),
  },
  read_at: null,
  created_at: microsecondsAgo(15),
};

const emptyListResponse: StaffNotificationListResponse = {
  data: [],
  meta: { current_page: 1, last_page: 1, per_page: 50, total: 0 },
};

const listWithBothResponse: StaffNotificationListResponse = {
  data: [announcementFixture, preRegFixture],
  meta: { current_page: 1, last_page: 1, per_page: 50, total: 2 },
};

// ---------------------------------------------------------------------------
// Default per-test handlers
// ---------------------------------------------------------------------------

function useDefaultHandlers() {
  server.use(
    http.get(`${API}/staff/notifications`, () =>
      HttpResponse.json(listWithBothResponse),
    ),
    http.get(`${API}/staff/notifications/unread-count`, () =>
      HttpResponse.json({ count: 2 } satisfies StaffUnreadCountResponse),
    ),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  mockPush.mockClear();
  useDefaultHandlers();
});

describe("NotificationsPage (POS)", () => {
  it("renders an announcement notification with its title and message preview", async () => {
    render(<NotificationsPage />);

    expect(
      await screen.findByText("Canteen closure Friday"),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Canteen will be closed on Friday for maintenance."),
    ).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("renders a pre-registration notification with 'New Pre-Registration' title and formatted preview", async () => {
    render(<NotificationsPage />);

    expect(await screen.findByText("New Pre-Registration")).toBeInTheDocument();

    expect(
      screen.getByText("Jose Reyes — subscription · Iloilo Branch"),
    ).toBeInTheDocument();
  });

  it("clicking an announcement opens the sheet and the view button navigates", async () => {
    server.use(
      http.patch(`${API}/staff/notifications/notif-a1/read`, () =>
        HttpResponse.json({ message: "Marked as read." } satisfies {
          message: string;
        }),
      ),
    );

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: /canteen closure friday/i,
    });

    await userEvent.click(item);

    const viewBtn = await screen.findByRole("button", {
      name: /view announcement/i,
    });
    await userEvent.click(viewBtn);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/announcements/3");
    });
  });

  it("clicking a pre-registration opens the sheet and the view button navigates", async () => {
    server.use(
      http.patch(`${API}/staff/notifications/notif-p1/read`, () =>
        HttpResponse.json({ message: "Marked as read." } satisfies {
          message: string;
        }),
      ),
    );

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: /new pre-registration/i,
    });

    await userEvent.click(item);

    const viewBtn = await screen.findByRole("button", {
      name: /view pre-registration/i,
    });
    await userEvent.click(viewBtn);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/pre-registrations/12");
    });
  });

  it("shows empty state when there are no notifications", async () => {
    server.use(
      http.get(`${API}/staff/notifications`, () =>
        HttpResponse.json(emptyListResponse),
      ),
      http.get(`${API}/staff/notifications/unread-count`, () =>
        HttpResponse.json({ count: 0 } satisfies StaffUnreadCountResponse),
      ),
    );

    render(<NotificationsPage />);

    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the 'Today' date group header for today's notifications", async () => {
    render(<NotificationsPage />);

    expect(await screen.findByText("Today")).toBeInTheDocument();
  });

  it("Unread tab filters to only unread notifications", async () => {
    server.use(
      http.get(`${API}/staff/notifications`, () =>
        HttpResponse.json({
          data: [
            announcementFixture,
            {
              ...preRegFixture,
              id: "notif-read",
              read_at: new Date().toISOString(),
            },
          ],
          meta: { current_page: 1, last_page: 1, per_page: 50, total: 2 },
        } satisfies StaffNotificationListResponse),
      ),
      http.get(`${API}/staff/notifications/unread-count`, () =>
        HttpResponse.json({ count: 1 } satisfies StaffUnreadCountResponse),
      ),
    );

    render(<NotificationsPage />);

    await screen.findByText("Canteen closure Friday");

    await userEvent.click(screen.getByRole("tab", { name: /unread/i }));

    await waitFor(() => {
      expect(screen.getByText("Canteen closure Friday")).toBeInTheDocument();
      expect(
        screen.queryByText("New Pre-Registration"),
      ).not.toBeInTheDocument();
    });
  });

  it("shows mark-all-read button when unread count > 0", async () => {
    render(<NotificationsPage />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Mark all notifications as read" }),
      ).toBeInTheDocument();
    });
  });

  it("shows clear-all button when notifications exist", async () => {
    render(<NotificationsPage />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Clear all notifications" }),
      ).toBeInTheDocument();
    });
  });

  // ---------------------------------------------------------------------------
  // Mutations: delete, mark-all-read, clear-all, and the error/pending paths
  // the first 265 lines never triggered (0% function coverage on these
  // handlers).
  // ---------------------------------------------------------------------------

  it("deleting a notification from its card menu removes it immediately and stays removed after the refetch", async () => {
    let notifications = [announcementFixture, preRegFixture];
    server.use(
      http.get(`${API}/staff/notifications`, () =>
        HttpResponse.json({
          data: notifications,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 50,
            total: notifications.length,
          },
        } satisfies StaffNotificationListResponse),
      ),
      http.get(`${API}/staff/notifications/unread-count`, () =>
        HttpResponse.json({
          count: notifications.filter((n) => n.read_at === null).length,
        } satisfies StaffUnreadCountResponse),
      ),
      http.delete(`${API}/staff/notifications/notif-p1`, () => {
        notifications = notifications.filter((n) => n.id !== "notif-p1");
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: "New Pre-Registration",
    });
    await userEvent.click(
      within(card).getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Delete"));

    // optimistic removal
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "New Pre-Registration" }),
      ).not.toBeInTheDocument();
    });

    // still gone once the settled refetch returns the server's own state
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "New Pre-Registration" }),
      ).not.toBeInTheDocument();
    });
  });

  it("rolls back and shows an error toast when deleting a notification fails", async () => {
    server.use(
      http.delete(`${API}/staff/notifications/notif-p1`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: "New Pre-Registration",
    });
    await userEvent.click(
      within(card).getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Delete"));

    // sonner renders the toast text twice in jsdom (H12)
    expect(
      (await screen.findAllByText("Failed to delete notification."))[0],
    ).toBeInTheDocument();

    // rolled back: the card is visible again
    expect(
      await screen.findByRole("button", { name: "New Pre-Registration" }),
    ).toBeInTheDocument();
  });

  it("deleting from the detail sheet shows a pending state, then closes the sheet", async () => {
    server.use(
      http.patch(`${API}/staff/notifications/notif-a1/read`, () =>
        HttpResponse.json({ message: "Marked as read." } satisfies {
          message: string;
        }),
      ),
      http.delete(`${API}/staff/notifications/notif-a1`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: /canteen closure friday/i,
    });
    await userEvent.click(card);

    const deleteBtn = await screen.findByRole("button", { name: "Delete" });
    await userEvent.click(deleteBtn);

    expect(
      await screen.findByRole("button", { name: "Deleting…" }),
    ).toBeInTheDocument();

    // onSettled closes the sheet (setSelectedNotification(null))
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Deleting…" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Delete" }),
      ).not.toBeInTheDocument();
    });
  });

  it("marking all as read shows a success toast and refetches the list", async () => {
    let getCalls = 0;
    server.use(
      http.get(`${API}/staff/notifications`, () => {
        getCalls += 1;
        return HttpResponse.json(listWithBothResponse);
      }),
      http.post(`${API}/staff/notifications/mark-all-read`, () =>
        HttpResponse.json({ message: "All marked as read." } satisfies {
          message: string;
        }),
      ),
    );

    render(<NotificationsPage />);
    await screen.findByText("Canteen closure Friday");
    getCalls = 0;

    await userEvent.click(
      screen.getByRole("button", { name: "Mark all notifications as read" }),
    );

    expect(
      (await screen.findAllByText("All notifications marked as read."))[0],
    ).toBeInTheDocument();
    await waitFor(() => expect(getCalls).toBeGreaterThan(0));
  });

  it("clearing all notifications deletes each one, closes the dialog and shows a success toast", async () => {
    const deletedIds: string[] = [];
    server.use(
      http.delete(`${API}/staff/notifications/:id`, ({ params }) => {
        deletedIds.push(params.id as string);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    render(<NotificationsPage />);
    await screen.findByText("Canteen closure Friday");

    await userEvent.click(
      screen.getByRole("button", { name: "Clear all notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Clear all" }),
    );

    await waitFor(() => {
      expect([...deletedIds].sort()).toEqual(["notif-a1", "notif-p1"]);
    });

    expect(
      (await screen.findAllByText("All notifications cleared."))[0],
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Clear all notifications?"),
    ).not.toBeInTheDocument();
  });

  it("rolls back the optimistic read state when marking as read fails (no error toast shown)", async () => {
    let patchCalls = 0;
    server.use(
      http.patch(`${API}/staff/notifications/notif-a1/read`, () => {
        patchCalls += 1;
        return HttpResponse.json(
          { message: "Server error" } satisfies ApiError,
          {
            status: 500,
          },
        );
      }),
    );

    render(<NotificationsPage />);
    await screen.findByText("Canteen closure Friday");
    await userEvent.click(screen.getByRole("tab", { name: /unread/i }));
    const card = await screen.findByRole("button", {
      name: "Canteen closure Friday",
    });

    // Use the card's own "Mark as read" menu item, not a click on the card
    // itself: that would also open the detail sheet, which marks the
    // background `inert`/`aria-hidden` and hides the card from queries.
    await userEvent.click(
      within(card).getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Mark as read"));

    await waitFor(() => expect(patchCalls).toBe(1));

    // no onSuccess/toast for this mutation's failure, and the rollback plus
    // the settled refetch (against the still-unread default handler) leave
    // it visible again in the Unread tab
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Canteen closure Friday" }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
