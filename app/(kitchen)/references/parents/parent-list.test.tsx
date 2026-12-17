import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";
import {
  deletedParentFixture,
  paginatedParentsFixture,
  parentFixture,
} from "@/__tests__/mocks/handlers";
import { useAuthStore, type AuthState } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";
import type { PaginatedParents } from "@/types/parent";

import ParentsPage from "./page";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  usePathname: () => "/references/parents",
  useParams: () => ({}),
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

describe("ParentsPage", () => {
  it("renders active parent name", async () => {
    render(<ParentsPage />);
    expect(await screen.findByText("Maria Dela Cruz")).toBeInTheDocument();
  });

  it("renders Active badge for an active parent", async () => {
    render(<ParentsPage />);
    await screen.findByText("Maria Dela Cruz");
    // "Active" appears in both the filter pill and the row badge
    expect(screen.getAllByText("Active").length).toBeGreaterThanOrEqual(2);
  });

  it("renders Disabled badge for a disabled parent", async () => {
    render(<ParentsPage />);
    await screen.findByText("Disabled Parent");
    // "Disabled" appears in both the filter pill and the row badge
    expect(screen.getAllByText("Disabled").length).toBeGreaterThanOrEqual(2);
  });

  it("renders Deleted badge when deleted_at is set", async () => {
    server.use(
      http.get(`${process.env.NEXT_PUBLIC_API_URL}/references/parents`, () =>
        HttpResponse.json({
          ...paginatedParentsFixture,
          data: [deletedParentFixture],
        } satisfies PaginatedParents),
      ),
    );

    render(<ParentsPage />);
    await screen.findByText("Deleted Parent");
    // "Deleted" appears in both the filter pill and the row badge
    expect(screen.getAllByText("Deleted").length).toBeGreaterThanOrEqual(2);
  });

  it("renders status filter pills", async () => {
    render(<ParentsPage />);
    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Active" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pending" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Disabled" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deleted" })).toBeInTheDocument();
  });

  it("clicking View navigates to the parent detail page", async () => {
    const user = userEvent.setup();
    render(<ParentsPage />);
    const viewButtons = await screen.findAllByRole("button", { name: /view/i });
    await user.click(viewButtons[0]);
    expect(mockPush).toHaveBeenCalledWith(
      `/references/parents/${paginatedParentsFixture.data[0].id}`,
    );
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before the parents arrive", () => {
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents`,
        () => new Promise(() => {}),
      ),
    );
    render(<ParentsPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no parents match", async () => {
    server.use(
      http.get(`${process.env.NEXT_PUBLIC_API_URL}/references/parents`, () =>
        HttpResponse.json({
          data: [],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 15,
            total: 0,
            from: null,
            to: null,
          },
        } satisfies PaginatedParents),
      ),
    );
    render(<ParentsPage />);
    expect(await screen.findByText("No parents found.")).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the list request fails", async () => {
    server.use(
      http.get(`${process.env.NEXT_PUBLIC_API_URL}/references/parents`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<ParentsPage />);
    expect(
      await screen.findByText("Failed to load parents. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<ParentsPage />);
    await screen.findByText("Maria Dela Cruz");
    expectRenderFixture("loaded");
  });

  // --- Requests ---------------------------------------------------------------

  it("sends the search term as a 'search' query param after the debounce transition", async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents`,
        ({ request }) => {
          requestedUrls.push(request.url);
          return HttpResponse.json(paginatedParentsFixture);
        },
      ),
    );
    render(<ParentsPage />);
    await screen.findByText("Maria Dela Cruz");

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search parents" }),
      "maria",
    );

    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) => new URL(url).searchParams.get("search") === "maria",
        ),
      ).toBe(true);
    });
  });

  it("debounces the search so each keystroke doesn't fire its own request (F-53)", async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents`,
        ({ request }) => {
          requestedUrls.push(request.url);
          return HttpResponse.json(paginatedParentsFixture);
        },
      ),
    );
    render(<ParentsPage />);
    await screen.findByText("Maria Dela Cruz");
    const requestsBeforeTyping = requestedUrls.length;

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search parents" }),
      "maria",
    );

    await waitFor(() => {
      expect(
        new URL(requestedUrls[requestedUrls.length - 1]).searchParams.get(
          "search",
        ),
      ).toBe("maria");
    });
    expect(requestedUrls.length).toBe(requestsBeforeTyping + 1);
  });

  it.each(["pending", "disabled", "deleted"])(
    "sends status=%s as a query param when that filter pill is clicked",
    async (status) => {
      const requestedUrls: string[] = [];
      server.use(
        http.get(
          `${process.env.NEXT_PUBLIC_API_URL}/references/parents`,
          ({ request }) => {
            requestedUrls.push(request.url);
            return HttpResponse.json(paginatedParentsFixture);
          },
        ),
      );
      const user = userEvent.setup();
      render(<ParentsPage />);
      await screen.findByText("Maria Dela Cruz");

      await user.click(
        screen.getByRole("button", {
          name: status.charAt(0).toUpperCase() + status.slice(1),
        }),
      );

      await waitFor(() => {
        expect(
          requestedUrls.some(
            (url) => new URL(url).searchParams.get("status") === status,
          ),
        ).toBe(true);
      });
    },
  );

  it("does not send a status query param for the 'All' pill", async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents`,
        ({ request }) => {
          requestedUrls.push(request.url);
          return HttpResponse.json(paginatedParentsFixture);
        },
      ),
    );
    const user = userEvent.setup();
    render(<ParentsPage />);
    await screen.findByText("Maria Dela Cruz");
    await user.click(screen.getByRole("button", { name: "Pending" }));
    await user.click(screen.getByRole("button", { name: "All" }));

    await waitFor(() => {
      const last = requestedUrls[requestedUrls.length - 1];
      expect(new URL(last).searchParams.get("status")).toBeNull();
    });
  });

  it("sends the page number as a query param and re-fires the request on pagination", async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get(
        `${process.env.NEXT_PUBLIC_API_URL}/references/parents`,
        ({ request }) => {
          requestedUrls.push(request.url);
          return HttpResponse.json({
            data: [parentFixture],
            meta: {
              current_page: 1,
              last_page: 2,
              per_page: 1,
              total: 2,
              from: 1,
              to: 1,
            },
          } satisfies PaginatedParents);
        },
      ),
    );
    const user = userEvent.setup();
    render(<ParentsPage />);
    await screen.findByText("Maria Dela Cruz");

    const initialRequestCount = requestedUrls.length;
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => {
      expect(requestedUrls.length).toBeGreaterThan(initialRequestCount);
    });
    expect(
      new URL(requestedUrls[requestedUrls.length - 1]).searchParams.get("page"),
    ).toBe("2");
  });

  // --- Enum values (parent status badge combinations) -------------------------

  it("renders the Pending badge for an unactivated, non-disabled, non-deleted parent", async () => {
    server.use(
      http.get(`${process.env.NEXT_PUBLIC_API_URL}/references/parents`, () =>
        HttpResponse.json({
          ...paginatedParentsFixture,
          data: [{ ...parentFixture, is_activated: false }],
        } satisfies PaginatedParents),
      ),
    );
    render(<ParentsPage />);
    await screen.findByText("Maria Dela Cruz");
    expect(screen.getAllByText("Pending").length).toBeGreaterThanOrEqual(2);
  });
});
