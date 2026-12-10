import { render, screen } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";
import { parentDetailFixture } from "@/__tests__/mocks/handlers";
import { useAuthStore, type AuthState } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";

import { ParentDetailScreen } from "./_components/parent-detail-screen";

import type { ApiError } from "@/types/auth";
import type { ParentDetail } from "@/types/parent";

const mockPush = jest.fn();
const mockUseParams = jest.fn(() => ({ id: "1" }));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  usePathname: () => "/references/parents/1",
  useParams: () => mockUseParams(),
}));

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

beforeEach(() => {
  mockPush.mockClear();
  mockUseParams.mockReturnValue({ id: "1" });
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: {
        id: 1,
        email: "admin@test.com",
        roles: ["admin"],
      },
      activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
      token: "test-token",
    } as AuthState),
  );
});

describe("ParentDetailPage", () => {
  it("renders parent name", async () => {
    render(<ParentDetailScreen rawId="1" />);
    expect(await screen.findByText("Maria Dela Cruz")).toBeInTheDocument();
  });

  it("shows Disable button for an active, non-deleted parent", async () => {
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    expect(
      screen.getByRole("button", { name: /disable/i }),
    ).toBeInTheDocument();
  });

  it("shows Enable button (not Disable) for a disabled parent", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            is_disabled: true,
          } satisfies ParentDetail),
      ),
    );

    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");

    expect(screen.getByRole("button", { name: /enable/i })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^disable$/i }),
    ).not.toBeInTheDocument();
  });

  it("shows Restore button (not Delete) for a deleted parent", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            deleted_at: "2026-06-01T00:00:00.000000Z",
          } satisfies ParentDetail),
      ),
    );

    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");

    expect(
      screen.getByRole("button", { name: /restore/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /delete/i }),
    ).not.toBeInTheDocument();
  });

  it("shows nothing (not a placeholder) for an empty-string phone, distinct from a never-filled-in one (F-43)", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            phone: "",
            address: null,
          } satisfies ParentDetail),
      ),
    );

    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");

    const phoneValue = screen.getByText("Phone").nextElementSibling;
    expect(phoneValue).not.toHaveTextContent("—");
    expect(phoneValue).toHaveTextContent("");
    // null (never filled in) still shows the placeholder.
    expect(screen.getByText("Address").nextElementSibling).toHaveTextContent(
      "—",
    );
  });

  it("calls disable API and shows success toast on Disable click", async () => {
    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");

    const disableBtn = screen.getByRole("button", { name: /disable/i });
    await user.click(disableBtn);

    expect(
      await screen.findByText(/parent access disabled/i),
    ).toBeInTheDocument();
  });

  it("calls resend activation API and shows success toast", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            is_activated: false,
          } satisfies ParentDetail),
      ),
    );

    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");

    const resendBtn = screen.getByRole("button", {
      name: /resend activation email/i,
    });
    await user.click(resendBtn);

    expect(
      await screen.findByText(/activation email resent/i),
    ).toBeInTheDocument();
  });

  it("calls restore API and shows success toast on Restore click", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            deleted_at: "2026-06-01T00:00:00.000000Z",
          } satisfies ParentDetail),
      ),
    );

    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");

    const restoreBtn = screen.getByRole("button", { name: /restore/i });
    await user.click(restoreBtn);

    expect(
      await screen.findByText(/parent account restored/i),
    ).toBeInTheDocument();
  });

  it("calls delete API and navigates away on Delete click", async () => {
    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");

    // Open the confirmation dialog
    const [deleteBtn] = screen.getAllByRole("button", { name: /^delete$/i });
    await user.click(deleteBtn);

    // Confirm deletion in the AlertDialog
    const confirmBtn = await screen.findByRole("button", {
      name: /^delete$/i,
      hidden: false,
    });
    await user.click(confirmBtn);

    expect(
      await screen.findByText(/parent account deleted/i),
    ).toBeInTheDocument();
    expect(mockPush).toHaveBeenCalledWith("/references/parents");
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before the parent arrives", () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () => new Promise(() => {}),
      ),
    );
    render(<ParentDetailScreen rawId="1" />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows its own error text and a Back to Parents button when the fetch fails", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({ message: "Server error" } satisfies ApiError, {
            status: 500,
          }),
      ),
    );
    render(<ParentDetailScreen rawId="1" />);
    expect(
      await screen.findByText("Failed to load parent. Please try again."),
    ).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Back to Parents" }));
    expect(mockPush).toHaveBeenCalledWith("/references/parents");
    expectRenderFixture("failed");
  });

  it("shows an Invalid parent ID message when the route param isn't a positive integer", () => {
    mockUseParams.mockReturnValue({ id: "not-a-number" });
    render(<ParentDetailScreen rawId="not-a-number" />);
    expect(screen.getByText("Invalid parent ID.")).toBeInTheDocument();
    expectRenderFixture("invalid-id");
  });

  it("renders the loaded view with linked students", async () => {
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    expect(screen.getByText("Linked Students (1)")).toBeInTheDocument();
    expect(screen.getByText("Juan Dela Cruz")).toBeInTheDocument();
    expectRenderFixture("loaded-view");
  });

  it("shows 'No linked students.' when the student list is empty", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            students: [],
          } satisfies ParentDetail),
      ),
    );
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    expect(screen.getByText("Linked Students (0)")).toBeInTheDocument();
    expect(screen.getByText("No linked students.")).toBeInTheDocument();
  });

  it("formats Member Since using the fixed clock, pinned to Asia/Manila display", async () => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    try {
      render(<ParentDetailScreen rawId="1" />);
      expect(await screen.findByText("Maria Dela Cruz")).toBeInTheDocument();
      expect(screen.getByText("January 1, 2026")).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  // --- Error paths (every mutation's onError) --------------------------------

  it("surfaces the API error message when Disable fails", async () => {
    server.use(
      http.post(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id/disable`,
        () =>
          HttpResponse.json(
            { message: "Cannot disable this parent." } satisfies ApiError,
            {
              status: 422,
            },
          ),
      ),
    );
    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    await user.click(screen.getByRole("button", { name: /disable/i }));
    expect(
      await screen.findByText("Cannot disable this parent."),
    ).toBeInTheDocument();
  });

  it("surfaces the API error message when Enable fails", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            is_disabled: true,
          } satisfies ParentDetail),
      ),
      http.post(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id/enable`,
        () =>
          HttpResponse.json(
            { message: "Cannot enable this parent." } satisfies ApiError,
            {
              status: 422,
            },
          ),
      ),
    );
    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    await user.click(screen.getByRole("button", { name: /enable/i }));
    expect(
      await screen.findByText("Cannot enable this parent."),
    ).toBeInTheDocument();
  });

  it("surfaces the API error message when resend activation fails", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            is_activated: false,
          } satisfies ParentDetail),
      ),
      http.post(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id/resend-activation`,
        () =>
          HttpResponse.json(
            {
              message: "Could not resend the activation email.",
            } satisfies ApiError,
            { status: 422 },
          ),
      ),
    );
    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    await user.click(
      screen.getByRole("button", { name: /resend activation email/i }),
    );
    expect(
      await screen.findByText("Could not resend the activation email."),
    ).toBeInTheDocument();
  });

  it("surfaces the API error message when Delete fails", async () => {
    server.use(
      http.delete(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json(
            { message: "Cannot delete this parent." } satisfies ApiError,
            {
              status: 422,
            },
          ),
      ),
    );
    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    const [deleteBtn] = screen.getAllByRole("button", { name: /^delete$/i });
    await user.click(deleteBtn);
    const confirmBtn = await screen.findByRole("button", {
      name: /^delete$/i,
      hidden: false,
    });
    await user.click(confirmBtn);
    expect(
      await screen.findByText("Cannot delete this parent."),
    ).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalledWith("/references/parents");
  });

  it("surfaces the API error message when Restore fails", async () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id`,
        () =>
          HttpResponse.json({
            ...parentDetailFixture,
            deleted_at: "2026-06-01T00:00:00.000000Z",
          } satisfies ParentDetail),
      ),
      http.post(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents/:id/restore`,
        () =>
          HttpResponse.json(
            { message: "Cannot restore this parent." } satisfies ApiError,
            {
              status: 422,
            },
          ),
      ),
    );
    const user = userEvent.setup();
    render(<ParentDetailScreen rawId="1" />);
    await screen.findByText("Maria Dela Cruz");
    await user.click(screen.getByRole("button", { name: /restore/i }));
    expect(
      await screen.findByText("Cannot restore this parent."),
    ).toBeInTheDocument();
  });
});
