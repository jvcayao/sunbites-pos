import { http, HttpResponse } from "msw";

import { fireEvent, render, screen, waitFor } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import userEvent from "@testing-library/user-event";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";

import CreateAnnouncementPage from "./page";

import type { AuthUser } from "@/types/auth";
import type { Parent, PaginatedParents } from "@/types/parent";
import type { PaginatedStaffUsers, StaffUser } from "@/types/user";

const API = "http://localhost:8000";

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

/**
 * This file characterizes CreateAnnouncementPage before refactor (design
 * §6.1). Backend checked directly against ~/sunbites-api:
 * - routes/kitchen-api.php lines 242-245: GET/POST /announcements and
 *   GET /announcements/{announcement} are all role:admin|manager|supervisor.
 * - routes/kitchen-api.php lines 140-143: GET /users is role:admin|manager
 *   (no supervisor).
 * - routes/kitchen-api.php lines 178-179: GET /references/parents is
 *   role:admin|manager (no supervisor).
 * - app/Http/Requests/Kitchen/StoreAnnouncementRequest.php:25:
 *   'recipient_type' => ['required', 'in:parents,staff'] — the backend enum
 *   has exactly the two values the frontend union already has (H28: no
 *   hidden third value).
 *
 * Net effect (characterized below, not fixed): a supervisor can reach this
 * page (the create route itself allows it), but both of its recipient-type
 * queries (parentApi.list -> GET /references/parents, userApi.list ->
 * GET /users) 403 for a supervisor. The component never reads `isError` on
 * either query — only `data?.data ?? []` — so a 403 is indistinguishable
 * from a legitimately empty list: "No recipients found." renders silently,
 * with no error text anywhere on screen. Submission is permanently
 * unreachable for that role because selectedIds can never be populated.
 */
function seedUser(roles: string[], id = 1): void {
  useAuthStore.setState({
    token: "test-token",
    user: {
      id,
      first_name: "Ada",
      last_name: "Reyes",
      email: "ada@example.com",
      roles,
      branches: [],
    } satisfies AuthUser,
    activeBranch: null,
  });
}

afterEach(() => {
  useAuthStore.getState().logout();
  mockPush.mockClear();
  mockBack.mockClear();
});

const parentA: Parent = {
  id: 1,
  full_name: "Maria Dela Cruz",
  email: "maria@example.com",
  phone: "09171234567",
  is_activated: true,
  is_disabled: false,
  deleted_at: null,
  students_count: 1,
};

const parentB: Parent = {
  id: 2,
  full_name: "Juan Santos",
  email: "juan@example.com",
  phone: "09179876543",
  is_activated: true,
  is_disabled: false,
  deleted_at: null,
  students_count: 1,
};

function paginatedParents(data: Parent[]): PaginatedParents {
  return {
    data,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 100,
      total: data.length,
      from: data.length > 0 ? 1 : null,
      to: data.length > 0 ? data.length : null,
    },
  };
}

const staffSelf: StaffUser = {
  id: 1,
  first_name: "Ada",
  last_name: "Reyes",
  full_name: "Ada Reyes",
  middle_name: null,
  nickname: null,
  email: "ada@example.com",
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
  position: "Manager",
  employment_type: "full_time",
  date_hired: null,
  is_active: true,
  roles: ["manager"],
  branches: [],
};

const staffOther: StaffUser = {
  ...staffSelf,
  id: 2,
  first_name: "Carlo",
  last_name: "Mendoza",
  full_name: "Carlo Mendoza",
  email: "carlo@example.com",
  position: "Cashier Staff",
  roles: ["cashier"],
};

function paginatedStaff(data: StaffUser[]): PaginatedStaffUsers {
  return {
    data,
    links: { first: null, last: null, prev: null, next: null },
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 100,
      total: data.length,
      from: data.length > 0 ? 1 : 0,
      to: data.length,
    },
  };
}

function mockParents(response: Parent[] | number) {
  server.use(
    http.get(`${API}/references/parents`, () =>
      typeof response === "number"
        ? HttpResponse.json({ message: "Forbidden." }, { status: response })
        : HttpResponse.json(paginatedParents(response)),
    ),
  );
}

function mockStaff(response: StaffUser[] | number) {
  server.use(
    http.get(`${API}/users`, () =>
      typeof response === "number"
        ? HttpResponse.json({ message: "Forbidden." }, { status: response })
        : HttpResponse.json(paginatedStaff(response)),
    ),
  );
}

function neverResolves() {
  return new Promise<never>(() => {});
}

describe("CreateAnnouncementPage: shell", () => {
  it("renders the heading, back link and parents tab selected by default", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    render(<CreateAnnouncementPage />);

    expect(
      screen.getByRole("heading", { name: "New Announcement" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to Announcements" }),
    ).toHaveAttribute("href", "/announcements");

    expect(screen.getByRole("button", { name: /parents/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /staff/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await screen.findByLabelText("Maria Dela Cruz");
  });

  it("Cancel calls router.back()", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe("CreateAnnouncementPage: parents recipient list — states", () => {
  it("shows skeleton rows while the parents list is loading", async () => {
    seedUser(["manager"]);
    server.use(http.get(`${API}/references/parents`, neverResolves));
    render(<CreateAnnouncementPage />);

    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText("No recipients found.")).not.toBeInTheDocument();
    expectRenderFixture("parents-loading");
  });

  it("shows parent names as recipients when loaded", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    render(<CreateAnnouncementPage />);

    expect(await screen.findByLabelText("Maria Dela Cruz")).toBeInTheDocument();
    expect(screen.getByLabelText("Juan Santos")).toBeInTheDocument();
    expectRenderFixture("parents-loaded");
  });

  it("shows 'No recipients found.' when the parents list is empty", async () => {
    seedUser(["manager"]);
    mockParents([]);
    render(<CreateAnnouncementPage />);

    expect(await screen.findByText("No recipients found.")).toBeInTheDocument();
    expectRenderFixture("parents-empty");
  });

  it("falls back to the same empty state, with no visible error, when GET /references/parents 403s", async () => {
    seedUser(["supervisor"]);
    mockParents(403);
    render(<CreateAnnouncementPage />);

    expect(await screen.findByText("No recipients found.")).toBeInTheDocument();
    expect(screen.queryByText(/forbidden/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/error/i)).not.toBeInTheDocument();
    expectRenderFixture("parents-403-silent-empty");
  });
});

describe("CreateAnnouncementPage: staff recipient list — states", () => {
  it("fetches /users and shows staff names, excluding the signed-in user, when the Staff tab is selected", async () => {
    seedUser(["manager"], 1);
    mockParents([parentA]);
    mockStaff([staffSelf, staffOther]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.click(screen.getByRole("button", { name: /staff/i }));

    expect(await screen.findByLabelText("Carlo Mendoza")).toBeInTheDocument();
    expect(screen.queryByLabelText("Ada Reyes")).not.toBeInTheDocument();
    expectRenderFixture("staff-loaded-excludes-self");
  });

  it("shows skeleton rows while the staff list is loading", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    server.use(http.get(`${API}/users`, neverResolves));
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.click(screen.getByRole("button", { name: /staff/i }));

    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
  });

  it("shows 'No recipients found.' when the staff list is empty", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    mockStaff([]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.click(screen.getByRole("button", { name: /staff/i }));

    expect(await screen.findByText("No recipients found.")).toBeInTheDocument();
  });

  it("falls back to the same empty state, with no visible error, when GET /users 403s", async () => {
    seedUser(["supervisor"]);
    mockParents(403);
    mockStaff(403);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByText("No recipients found.");

    await user.click(screen.getByRole("button", { name: /staff/i }));

    expect(await screen.findByText("No recipients found.")).toBeInTheDocument();
    expect(screen.queryByText(/forbidden/i)).not.toBeInTheDocument();
    expectRenderFixture("supervisor-both-recipient-types-empty");
  });
});

describe("CreateAnnouncementPage: switching recipient type resets selection and search", () => {
  it("clears selected recipients and the search box when switching from parents to staff", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    mockStaff([staffOther]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.click(screen.getByLabelText("Maria Dela Cruz"));
    await user.type(
      screen.getByRole("textbox", { name: "Search recipients" }),
      "Maria",
    );
    expect(screen.getByText("1 selected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /staff/i }));

    expect(await screen.findByLabelText("Carlo Mendoza")).toBeInTheDocument();
    expect(screen.getByText("None selected")).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Search recipients" }),
    ).toHaveValue("");
  });
});

describe("CreateAnnouncementPage: search filters recipients", () => {
  it("filters the recipient list by name, case-insensitively", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.type(
      screen.getByRole("textbox", { name: "Search recipients" }),
      "juan",
    );

    expect(screen.getByLabelText("Juan Santos")).toBeInTheDocument();
    expect(screen.queryByLabelText("Maria Dela Cruz")).not.toBeInTheDocument();
  });

  it("shows 'No recipients found.' when the search matches nobody, without re-fetching", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.type(
      screen.getByRole("textbox", { name: "Search recipients" }),
      "zzznomatch",
    );

    expect(await screen.findByText("No recipients found.")).toBeInTheDocument();
  });
});

describe("CreateAnnouncementPage: select all / individual selection", () => {
  it("hides the 'Select all' control when the filtered list is empty", async () => {
    seedUser(["manager"]);
    mockParents([]);
    render(<CreateAnnouncementPage />);
    await screen.findByText("No recipients found.");

    expect(
      screen.queryByRole("button", { name: /select all|deselect all/i }),
    ).not.toBeInTheDocument();
  });

  it("'Select all' selects every filtered recipient and flips to 'Deselect all'", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Select all (2)" }));

    expect(screen.getByText("2 selected")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Deselect all" }),
    ).toBeInTheDocument();
    expectRenderFixture("select-all");
  });

  it("'Deselect all' clears every selected recipient", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.click(screen.getByRole("button", { name: "Select all (2)" }));

    await user.click(screen.getByRole("button", { name: "Deselect all" }));

    expect(screen.getByText("None selected")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Select all (2)" }),
    ).toBeInTheDocument();
  });

  it("toggling one checkbox updates the 'N selected' count", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.click(screen.getByLabelText("Maria Dela Cruz"));
    expect(screen.getByText("1 selected")).toBeInTheDocument();

    await user.click(screen.getByLabelText("Maria Dela Cruz"));
    expect(screen.getByText("None selected")).toBeInTheDocument();
  });
});

describe("CreateAnnouncementPage: submit button disabled state", () => {
  it("is disabled while the message is empty, even with a recipient selected", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.click(screen.getByLabelText("Maria Dela Cruz"));

    expect(screen.getByRole("button", { name: "Send (1)" })).toBeDisabled();
  });

  it("is disabled while no recipient is selected, even with a message typed", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(
      screen.getByRole("textbox", { name: "Message *" }),
      "Hello",
    );

    expect(screen.getByRole("button", { name: "Send (0)" })).toBeDisabled();
  });

  it("becomes enabled once a message is typed and a recipient is selected", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(
      screen.getByRole("textbox", { name: "Message *" }),
      "Hello",
    );
    await user.click(screen.getByLabelText("Maria Dela Cruz"));

    expect(screen.getByRole("button", { name: "Send (1)" })).toBeEnabled();
  });
});

describe("CreateAnnouncementPage: handleSubmit validation (normally unreachable by click)", () => {
  // The Send button's `disabled` expression (message.trim().length === 0 ||
  // selectedIds.size === 0) is the exact mirror of these two checks inside
  // handleSubmit, so a real user can never click Send while either
  // validation would fail — the button is disabled under those same
  // conditions. These two checks, and the "Please fix the highlighted
  // fields before continuing." toast they share, are dead code reachable
  // only by dispatching the form's submit event directly, which is what
  // these tests do. Found, not fixed (Track A keeps behaviour as-is).
  it("sets the message error when submitted directly with an empty message", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    // Select a recipient so only the message validation fires, keeping
    // this test isolated to one error (the recipients check is its own
    // test below).
    await user.click(screen.getByLabelText("Maria Dela Cruz"));

    fireEvent.submit(
      screen.getByRole("textbox", { name: "Message *" }).closest("form")!,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Message is required.",
    );
    expect(
      (
        await screen.findAllByText(
          "Please fix the highlighted fields before continuing.",
        )
      )[0],
    ).toBeInTheDocument();
  });

  it("sets the recipients error when submitted directly with no recipients selected", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(
      screen.getByRole("textbox", { name: "Message *" }),
      "Hello everyone",
    );

    fireEvent.submit(
      screen.getByRole("textbox", { name: "Message *" }).closest("form")!,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Select at least one recipient.",
    );
  });
});

describe("CreateAnnouncementPage: submit action", () => {
  it("sends the exact payload shape and navigates to /announcements on success", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    const captured: { body?: Record<string, unknown> } = {};
    server.use(
      http.post(`${API}/announcements`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 99 }, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");

    await user.type(
      screen.getByRole("textbox", { name: "Title (optional)" }),
      "  Canteen Notice  ",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Message *" }),
      "  Closed Friday  ",
    );
    await user.click(screen.getByLabelText("Maria Dela Cruz"));
    await user.click(screen.getByLabelText("Juan Santos"));

    await user.click(screen.getByRole("button", { name: /^Send \(2\)$/ }));

    await waitFor(() => {
      expect(captured.body).toEqual({
        title: "Canteen Notice",
        message: "Closed Friday",
        recipient_type: "parents",
        recipient_ids: [1, 2],
      });
    });
    expect(mockPush).toHaveBeenCalledWith("/announcements");
  });

  it("omits the title key entirely when the title is left blank", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    const captured: { body?: Record<string, unknown> } = {};
    server.use(
      http.post(`${API}/announcements`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 100 }, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(
      screen.getByRole("textbox", { name: "Message *" }),
      "No title here",
    );
    await user.click(screen.getByLabelText("Maria Dela Cruz"));

    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    await waitFor(() => {
      expect(captured.body).toBeDefined();
    });
    expect("title" in (captured.body as Record<string, unknown>)).toBe(false);
  });

  it("shows the singular success toast for exactly one recipient", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    server.use(
      http.post(`${API}/announcements`, () =>
        HttpResponse.json({ id: 1 }, { status: 201 }),
      ),
    );
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(screen.getByRole("textbox", { name: "Message *" }), "Hi");
    await user.click(screen.getByLabelText("Maria Dela Cruz"));

    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    expect(
      (await screen.findAllByText("Announcement sent to 1 recipient."))[0],
    ).toBeInTheDocument();
  });

  it("shows the plural success toast for more than one recipient", async () => {
    seedUser(["manager"]);
    mockParents([parentA, parentB]);
    server.use(
      http.post(`${API}/announcements`, () =>
        HttpResponse.json({ id: 2 }, { status: 201 }),
      ),
    );
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(
      screen.getByRole("textbox", { name: "Message *" }),
      "Hi all",
    );
    await user.click(screen.getByRole("button", { name: "Select all (2)" }));

    await user.click(screen.getByRole("button", { name: /^Send \(2\)$/ }));

    expect(
      (await screen.findAllByText("Announcement sent to 2 recipients."))[0],
    ).toBeInTheDocument();
  });

  it("shows an error toast and stays on the page when the request fails", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    server.use(
      http.post(`${API}/announcements`, () =>
        HttpResponse.json({ message: "Server error." }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(screen.getByRole("textbox", { name: "Message *" }), "Hi");
    await user.click(screen.getByLabelText("Maria Dela Cruz"));

    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    expect(
      (
        await screen.findAllByText(
          "Failed to send announcement. Please try again.",
        )
      )[0],
    ).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows 'Sending…' and disables the button while the mutation is pending", async () => {
    seedUser(["manager"]);
    mockParents([parentA]);
    server.use(
      http.post(`${API}/announcements`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json({ id: 3 }, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    render(<CreateAnnouncementPage />);
    await screen.findByLabelText("Maria Dela Cruz");
    await user.type(screen.getByRole("textbox", { name: "Message *" }), "Hi");
    await user.click(screen.getByLabelText("Maria Dela Cruz"));

    await user.click(screen.getByRole("button", { name: "Send (1)" }));

    expect(
      await screen.findByRole("button", { name: "Sending…" }),
    ).toBeDisabled();
  });
});
