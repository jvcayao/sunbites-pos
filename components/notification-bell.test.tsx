import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";
import { NotificationBell } from "./notification-bell";
import type {
  StaffNotification,
  StaffNotificationListResponse,
  StaffUnreadCountResponse,
} from "@/types/staff-notification";
import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

jest.mock("@/components/providers/echo-provider", () => ({
  useEcho: () => null,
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
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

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
    submitted_at: "2026-07-01T04:00:00.000000Z",
  },
  read_at: null,
  created_at: "2026-07-01T04:00:00.000000Z",
};

function setupHandlers(count: number, items: StaffNotification[] = []) {
  server.use(
    http.get(`${API}/staff/notifications/unread-count`, () =>
      HttpResponse.json({ count } satisfies StaffUnreadCountResponse),
    ),
    http.get(`${API}/staff/notifications`, () =>
      HttpResponse.json({
        data: items,
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 20,
          total: items.length,
        },
      } satisfies StaffNotificationListResponse),
    ),
  );
}

describe("NotificationBell (POS)", () => {
  it("renders bell button without badge when unread count is 0", async () => {
    setupHandlers(0);
    render(<NotificationBell />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Notifications" }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("3")).not.toBeInTheDocument();
  });

  it("renders badge with unread count when count > 0", async () => {
    setupHandlers(3);
    render(<NotificationBell />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "3 unread notifications" }),
      ).toBeInTheDocument();
    });
  });

  it("clicking bell opens the notification panel", async () => {
    setupHandlers(0, []);
    render(<NotificationBell />);
    await waitFor(() => screen.getByRole("button", { name: "Notifications" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Notifications" }),
    );
    await waitFor(() => {
      expect(screen.getByText("View all notifications →")).toBeInTheDocument();
    });
  });

  it("shows empty state when notification list is empty", async () => {
    setupHandlers(0, []);
    render(<NotificationBell />);
    await userEvent.click(
      screen.getByRole("button", { name: "Notifications" }),
    );
    await waitFor(() => {
      expect(screen.getByText("You're all caught up")).toBeInTheDocument();
    });
  });

  it("shows mark-all-read button only when unread count > 0", async () => {
    setupHandlers(2, []);
    render(<NotificationBell />);
    await waitFor(() =>
      screen.getByRole("button", { name: "2 unread notifications" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "2 unread notifications" }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Mark all as read" }),
      ).toBeInTheDocument();
    });
  });

  it("shows an error toast when deleting from the panel's list fails (F-44)", async () => {
    setupHandlers(1, [preRegFixture]);
    server.use(
      http.delete(`${API}/staff/notifications/notif-p1`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole("button", { name: "1 unread notifications" }),
    );
    const card = await screen.findByRole("button", {
      name: "New Pre-Registration",
    });
    await userEvent.click(
      within(card).getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Delete"));

    expect(
      (await screen.findAllByText("Failed to delete notification."))[0],
    ).toBeInTheDocument();
  });

  it("shows an error toast when deleting from the detail sheet fails (F-44)", async () => {
    setupHandlers(1, [preRegFixture]);
    server.use(
      http.patch(`${API}/staff/notifications/notif-p1/read`, () =>
        HttpResponse.json({ message: "Marked as read." }),
      ),
      http.delete(`${API}/staff/notifications/notif-p1`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole("button", { name: "1 unread notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "New Pre-Registration" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );

    expect(
      (await screen.findAllByText("Failed to delete notification."))[0],
    ).toBeInTheDocument();
  });
});
