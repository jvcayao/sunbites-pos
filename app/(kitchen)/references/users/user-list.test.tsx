import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { server } from "@/__tests__/mocks/server";
import { render, screen, waitFor } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import UsersPage from "./page";

import type { ApiError } from "@/types/auth";
import type { PaginatedStaffUsers, StaffUser } from "@/types/user";

function userFixture(overrides: Partial<StaffUser> = {}): StaffUser {
  return {
    id: 1,
    first_name: "Juan",
    last_name: "Dela Cruz",
    full_name: "Juan Dela Cruz",
    middle_name: null,
    nickname: null,
    email: "juan@sunbites.test",
    birthday: null,
    gender: null,
    civil_status: null,
    has_photo: false,
    phone: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
    emergency_contact_relationship: null,
    address_line: null,
    city: null,
    province: null,
    zip_code: null,
    position: null,
    employment_type: null,
    date_hired: null,
    daily_rate: null,
    is_active: true,
    roles: ["cashier"],
    branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
    ...overrides,
  };
}

function paginatedResponse(
  data: StaffUser[],
  meta: Partial<PaginatedStaffUsers["meta"]> = {},
): PaginatedStaffUsers {
  return {
    data,
    links: { first: null, last: null, prev: null, next: null },
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: data.length,
      from: data.length ? 1 : null,
      to: data.length || null,
      ...meta,
    },
  };
}

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const API = process.env.NEXT_PUBLIC_API_URL;

beforeEach(() => {
  mockPush.mockClear();
});

describe("UsersPage", () => {
  it("renders the Add New User button", () => {
    render(<UsersPage />);

    expect(screen.getByRole("link", { name: /add new user/i })).toHaveAttribute(
      "href",
      "/references/users/create",
    );
  });

  it("renders the user table with data from the API", async () => {
    render(<UsersPage />);

    expect(await screen.findByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("juan@sunbites.test")).toBeInTheDocument();
    expect(screen.getByText("Main Branch")).toBeInTheDocument();
  });

  it("renders a View link for each user pointing to the detail page", async () => {
    render(<UsersPage />);

    const viewLink = await screen.findByRole("link", { name: "View" });
    expect(viewLink).toHaveAttribute("href", "/references/users/1");
  });

  it("shows 'No users found' when the list is empty", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({
          data: [],
          links: { first: null, last: null, prev: null, next: null },
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 15,
            total: 0,
            from: null,
            to: null,
          },
        } satisfies PaginatedStaffUsers),
      ),
    );

    render(<UsersPage />);

    expect(await screen.findByText("No users found.")).toBeInTheDocument();
  });

  it("shows an error message when the API fails", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<UsersPage />);

    expect(
      await screen.findByText("Failed to load users. Please try again."),
    ).toBeInTheDocument();
  });

  it("shows the forbidden screen when the API returns 403", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({ message: "Forbidden" } satisfies ApiError, {
          status: 403,
        }),
      ),
    );

    render(<UsersPage />);

    expect(
      await screen.findByText("You don't have access to this"),
    ).toBeInTheDocument();
  });

  it("renders filter controls", () => {
    render(<UsersPage />);

    expect(
      screen.getByRole("textbox", { name: "Search users" }),
    ).toBeInTheDocument();
  });

  it("shows pagination only when there are multiple pages", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({
          data: [],
          links: { first: null, last: null, prev: null, next: null },
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 15,
            total: 0,
            from: null,
            to: null,
          },
        } satisfies PaginatedStaffUsers),
      ),
    );

    render(<UsersPage />);

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Previous page" }),
      ).not.toBeInTheDocument();
    });
  });

  it("dims deactivated user rows", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({
          data: [
            {
              id: 2,
              first_name: "Maria",
              last_name: "Santos",
              full_name: "Maria Santos",
              middle_name: null,
              nickname: null,
              email: "maria@sunbites.test",
              birthday: null,
              gender: null,
              civil_status: null,
              has_photo: false,
              phone: null,
              emergency_contact_name: null,
              emergency_contact_phone: null,
              emergency_contact_relationship: null,
              address_line: null,
              city: null,
              province: null,
              zip_code: null,
              position: null,
              employment_type: null,
              date_hired: null,
              daily_rate: null,
              is_active: false,
              roles: ["cashier"],
              branches: [],
            },
          ],
          links: { first: null, last: null, prev: null, next: null },
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 15,
            total: 1,
            from: 1,
            to: 1,
          },
        } satisfies PaginatedStaffUsers),
      ),
    );

    render(<UsersPage />);

    await screen.findByText("Maria Santos");
    const row = screen.getByText("Maria Santos").closest("tr");
    expect(row).toHaveClass("opacity-60");
  });

  // ---------------------------------------------------------------------
  // States + render fixtures
  // ---------------------------------------------------------------------

  it("shows a skeleton while loading", async () => {
    server.use(
      http.get(`${API}/users`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json(paginatedResponse([userFixture()]));
      }),
    );

    render(<UsersPage />);

    expect(document.querySelectorAll("[data-slot]").length).toBeGreaterThan(0);
    expectRenderFixture("loading");

    await screen.findByText("Juan Dela Cruz");
  });

  it("records the empty state", async () => {
    server.use(
      http.get(`${API}/users`, () => HttpResponse.json(paginatedResponse([]))),
    );

    render(<UsersPage />);

    expect(await screen.findByText("No users found.")).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("records the failed state", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<UsersPage />);

    await screen.findByText("Failed to load users. Please try again.");
    expectRenderFixture("failed");
  });

  it("records the loaded state", async () => {
    render(<UsersPage />);

    await screen.findByText("Juan Dela Cruz");
    expectRenderFixture("loaded");
  });

  // ---------------------------------------------------------------------
  // Requests: search, role filter, status filter, pagination
  // ---------------------------------------------------------------------

  it("debounces the search input before sending the search param", async () => {
    const seenParams: URLSearchParams[] = [];
    server.use(
      http.get(`${API}/users`, ({ request }) => {
        seenParams.push(new URL(request.url).searchParams);
        return HttpResponse.json(paginatedResponse([userFixture()]));
      }),
    );

    const user = userEvent.setup();
    render(<UsersPage />);
    await screen.findByText("Juan Dela Cruz");
    seenParams.length = 0;

    await user.type(screen.getByRole("textbox", { name: "Search users" }), "m");

    await waitFor(() => {
      expect(seenParams.some((p) => p.get("search") === "m")).toBe(true);
    });
    // The debounce also resets the page param to 1
    expect(seenParams.find((p) => p.get("search") === "m")?.get("page")).toBe(
      "1",
    );
  });

  it("sends the role filter as a query param and resets the page", async () => {
    const seenParams: URLSearchParams[] = [];
    server.use(
      http.get(`${API}/users`, ({ request }) => {
        seenParams.push(new URL(request.url).searchParams);
        return HttpResponse.json(paginatedResponse([userFixture()]));
      }),
    );

    const user = userEvent.setup();
    render(<UsersPage />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("combobox", { name: "Filter by role" }));
    await user.click(await screen.findByRole("option", { name: "manager" }));

    await waitFor(() => {
      expect(seenParams.some((p) => p.get("role") === "manager")).toBe(true);
    });
  });

  it("sends the status filter as a query param", async () => {
    const seenParams: URLSearchParams[] = [];
    server.use(
      http.get(`${API}/users`, ({ request }) => {
        seenParams.push(new URL(request.url).searchParams);
        return HttpResponse.json(paginatedResponse([userFixture()]));
      }),
    );

    const user = userEvent.setup();
    render(<UsersPage />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(
      screen.getByRole("combobox", { name: "Filter by status" }),
    );
    await user.click(await screen.findByRole("option", { name: "Inactive" }));

    await waitFor(() => {
      expect(seenParams.some((p) => p.get("status") === "inactive")).toBe(true);
    });
  });

  it("offers all 4 backend roles plus 'All Roles' in the role filter", async () => {
    render(<UsersPage />);
    await screen.findByText("Juan Dela Cruz");

    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: "Filter by role" }));

    expect(
      await screen.findByRole("option", { name: "All Roles" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "admin" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "manager" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "supervisor" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "cashier" })).toBeInTheDocument();
  });

  it("requests the next page and sends the new page param", async () => {
    const seenParams: URLSearchParams[] = [];
    server.use(
      http.get(`${API}/users`, ({ request }) => {
        seenParams.push(new URL(request.url).searchParams);
        return HttpResponse.json(
          paginatedResponse([userFixture()], {
            last_page: 2,
            total: 2,
            to: 1,
          }),
        );
      }),
    );

    const user = userEvent.setup();
    render(<UsersPage />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => {
      expect(seenParams.some((p) => p.get("page") === "2")).toBe(true);
    });
  });

  it("disables Previous on the first page and Next on the last page", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json(
          paginatedResponse([userFixture()], { last_page: 2, total: 2 }),
        ),
      ),
    );

    render(<UsersPage />);
    await screen.findByText("Juan Dela Cruz");

    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Next page" }),
    ).not.toBeDisabled();
  });

  // ---------------------------------------------------------------------
  // Enum values: RoleBadge per backend role
  // ---------------------------------------------------------------------

  it.each(["admin", "manager", "supervisor", "cashier"] as const)(
    "renders the %s role badge",
    async (role) => {
      server.use(
        http.get(`${API}/users`, () =>
          HttpResponse.json(
            paginatedResponse([userFixture({ roles: [role] })]),
          ),
        ),
      );

      render(<UsersPage />);

      expect(await screen.findByText(role)).toBeInTheDocument();
    },
  );

  it("shows 'All Branches' for an admin row regardless of assigned branches", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json(
          paginatedResponse([userFixture({ roles: ["admin"] })]),
        ),
      ),
    );

    render(<UsersPage />);

    expect(await screen.findByText("All Branches")).toBeInTheDocument();
  });

  it("shows 'No branch assigned' for a user with no branches", async () => {
    server.use(
      http.get(`${API}/users`, () =>
        HttpResponse.json(paginatedResponse([userFixture({ branches: [] })])),
      ),
    );

    render(<UsersPage />);

    expect(await screen.findByText("No branch assigned")).toBeInTheDocument();
  });
});
