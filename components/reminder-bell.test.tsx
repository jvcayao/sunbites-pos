import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";
import { ReminderBell } from "./reminder-bell";
import type { ReminderBellCount } from "@/types/reminder";

const API = process.env.NEXT_PUBLIC_API_URL;

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

let mockAuthState: {
  activeBranch: { id: number; name: string; slug: string } | null;
} = {
  activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
};
jest.mock("@/lib/store/auth", () => ({
  useAuthStore: Object.assign(
    (sel: (s: typeof mockAuthState) => unknown) => sel(mockAuthState),
    {
      // apiClient.ts reads the token/branch via getState(), not the hook.
      getState: () => mockAuthState,
    },
  ),
}));

function setupBellCount(count: number) {
  server.use(
    http.get(`${API}/reminders/bell-count`, () =>
      HttpResponse.json({ count } satisfies ReminderBellCount),
    ),
  );
}

beforeEach(() => {
  mockPush.mockClear();
  mockAuthState = {
    activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
  };
});

describe("ReminderBell", () => {
  it("renders with the generic label and no badge when there is no active branch", async () => {
    mockAuthState = { activeBranch: null };
    let requested = false;
    server.use(
      http.get(`${API}/reminders/bell-count`, () => {
        requested = true;
        return HttpResponse.json({ count: 5 } satisfies ReminderBellCount);
      }),
    );

    render(<ReminderBell />);

    expect(
      screen.getByRole("button", { name: "Payment reminders" }),
    ).toBeInTheDocument();
    // Give any in-flight request a chance to resolve, then confirm none was made.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(requested).toBe(false);
  });

  it("renders with the generic label and no badge when count is 0", async () => {
    setupBellCount(0);
    render(<ReminderBell />);

    const button = await screen.findByRole("button", {
      name: "Payment reminders",
    });
    expect(button).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("renders the specific aria-label and visible badge when count > 0", async () => {
    setupBellCount(7);
    render(<ReminderBell />);

    expect(
      await screen.findByRole("button", {
        name: "7 parents pending payment reminder",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("caps the visible badge at 99+ when count exceeds 99", async () => {
    setupBellCount(150);
    render(<ReminderBell />);

    expect(
      await screen.findByRole("button", {
        name: "150 parents pending payment reminder",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("99+")).toBeInTheDocument();
  });

  it("navigates to /reminders when clicked, regardless of count", async () => {
    setupBellCount(7);
    const user = userEvent.setup();
    render(<ReminderBell />);

    const button = await screen.findByRole("button", {
      name: "7 parents pending payment reminder",
    });
    await user.click(button);

    expect(mockPush).toHaveBeenCalledWith("/reminders");
  });

  it("navigates to /reminders when clicked with count 0", async () => {
    setupBellCount(0);
    const user = userEvent.setup();
    render(<ReminderBell />);

    const button = await screen.findByRole("button", {
      name: "Payment reminders",
    });
    await user.click(button);

    expect(mockPush).toHaveBeenCalledWith("/reminders");
  });

  it("applies a custom className alongside the base classes", async () => {
    setupBellCount(0);
    render(<ReminderBell className="custom-class" />);

    const button = await screen.findByRole("button", {
      name: "Payment reminders",
    });
    expect(button).toHaveClass("custom-class");
    await waitFor(() => expect(button).toBeInTheDocument());
  });
});
