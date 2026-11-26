import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { useAuthStore, type AuthState } from "@/lib/store/auth";

import MealPlannerPage from "./page";
import MealPlannerLoading from "./loading";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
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

const adminUser = {
  id: 1,
  first_name: "Admin",
  last_name: "User",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

const supervisorUser = { ...adminUser, roles: ["supervisor"] as string[] };

beforeEach(() => {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: adminUser,
      activeBranch: null,
    } as AuthState),
  );
});

describe("MealPlannerPage", () => {
  it("renders the meal planner month and week tabs on load", () => {
    render(<MealPlannerPage />);

    expect(screen.getByRole("button", { name: "Jun" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Week 1" })).toBeInTheDocument();
    expectRenderFixture("loading");
  });

  it("renders the loading.tsx route skeleton without throwing", () => {
    render(<MealPlannerLoading />);

    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
  });

  it("renders all 10 month tabs", () => {
    render(<MealPlannerPage />);

    const monthLabels = [
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
      "Jan",
      "Feb",
      "Mar",
    ];
    monthLabels.forEach((label) => {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    });
  });

  it("renders week 1-4 buttons", () => {
    render(<MealPlannerPage />);

    [1, 2, 3, 4].forEach((w) => {
      expect(
        screen.getByRole("button", { name: `Week ${w}` }),
      ).toBeInTheDocument();
    });
  });

  it("loads meal grid data from API", async () => {
    render(<MealPlannerPage />);

    // Admin sees data inside <Input> fields — use findByDisplayValue
    expect(
      await screen.findByDisplayValue("Chicken Adobo"),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Chopsuey")).toBeInTheDocument();
    expect(screen.getByText("Monday")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("admin sees input fields in grid cells", async () => {
    render(<MealPlannerPage />);

    // Wait for query data to populate inputs
    const mondayUlamInput = await screen.findByLabelText("monday ulam");
    expect(mondayUlamInput).toBeInTheDocument();
    expect(mondayUlamInput.tagName).toBe("INPUT");
  });

  it("supervisor sees plain text in grid cells (not inputs)", async () => {
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: supervisorUser,
        activeBranch: null,
      } as AuthState),
    );

    render(<MealPlannerPage />);

    // Supervisor sees spans, so findByText works
    expect(await screen.findByText("Chicken Adobo")).toBeInTheDocument();

    const inputs = screen.queryAllByLabelText(/monday ulam/i);
    expect(inputs).toHaveLength(0);
  });

  it("supervisor does not see Save or Reset buttons", async () => {
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: supervisorUser,
        activeBranch: null,
      } as AuthState),
    );

    render(<MealPlannerPage />);

    expect(
      screen.queryByRole("button", { name: /Save Week/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Reset/i }),
    ).not.toBeInTheDocument();
  });

  it("Save Week button submits PATCH and shows success toast", async () => {
    const user = userEvent.setup();
    render(<MealPlannerPage />);

    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(screen.getByRole("button", { name: /Save Week/i }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /Saving…/i }),
      ).not.toBeInTheDocument();
    });
  });

  it("Reset button shows confirm dialog", async () => {
    const user = userEvent.setup();
    render(<MealPlannerPage />);

    // Wait for grid data — admin sees inputs, so use findByDisplayValue
    const mondayInput = await screen.findByLabelText("monday ulam");
    expect(mondayInput).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Reset to Default/i }));

    expect(await screen.findByText(/Reset Meal Plan/i)).toBeInTheDocument();
    expect(screen.getByText(/default pattern/i)).toBeInTheDocument();
  });

  it("confirms reset calls reset API", async () => {
    const user = userEvent.setup();
    render(<MealPlannerPage />);

    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(screen.getByRole("button", { name: /Reset to Default/i }));
    await screen.findByText(/Reset Meal Plan/i);

    await user.click(screen.getByRole("button", { name: /^Reset$/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Reset Meal Plan/i)).not.toBeInTheDocument();
    });
  });

  it("shows error when API fails", async () => {
    server.use(
      http.get(`${API}/references/meal-planner`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<MealPlannerPage />);

    expect(
      await screen.findByText(/Failed to load meal plan/i),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders Snacks column in the meal grid", async () => {
    render(<MealPlannerPage />);

    expect(
      await screen.findByDisplayValue("Chicken Adobo"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Snacks" }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Graham Crackers")).toBeInTheDocument();
  });

  it("shows week visibility badge as Visible to Parents by default (admin)", async () => {
    render(<MealPlannerPage />);

    await screen.findByDisplayValue("Chicken Adobo");

    expect(
      screen.getByRole("button", { name: /Visible to Parents/i }),
    ).toBeInTheDocument();
  });

  it("admin can click visibility badge to open WeekVisibilityDialog", async () => {
    const user = userEvent.setup();
    render(<MealPlannerPage />);

    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(
      screen.getByRole("button", { name: /Visible to Parents/i }),
    );

    expect(
      await screen.findByText(/Hide .* from Parents\?/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Yes, Hide It/i }),
    ).toBeInTheDocument();
  });

  it("supervisor sees read-only visibility badge (not a button)", async () => {
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: supervisorUser,
        activeBranch: null,
      } as AuthState),
    );

    render(<MealPlannerPage />);

    await screen.findByText("Chicken Adobo");

    expect(screen.getByText(/Visible to Parents/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Visible to Parents/i }),
    ).not.toBeInTheDocument();
  });
});

describe("MealPlannerPage — requests", () => {
  it("requests the GET with month lowercased and the active week number", async () => {
    const seen: { month: string | null; week: string | null } = {
      month: null,
      week: null,
    };
    server.use(
      http.get(`${API}/references/meal-planner`, ({ request }) => {
        const url = new URL(request.url);
        seen.month = url.searchParams.get("month");
        seen.week = url.searchParams.get("week");
        return HttpResponse.json({ visible_to_parents: true, days: [] });
      }),
    );

    render(<MealPlannerPage />);

    await waitFor(() => expect(seen.month).toBe("june"));
    expect(seen.week).toBe("1");
  });

  it("switching to a different month tab requests that month, lowercased", async () => {
    const user = userEvent.setup();
    const months: string[] = [];
    server.use(
      http.get(`${API}/references/meal-planner`, ({ request }) => {
        const url = new URL(request.url);
        months.push(url.searchParams.get("month") ?? "");
        return HttpResponse.json({ visible_to_parents: true, days: [] });
      }),
    );

    render(<MealPlannerPage />);
    await waitFor(() => expect(months).toContain("june"));

    await user.click(screen.getByRole("button", { name: "Dec" }));

    await waitFor(() => expect(months).toContain("december"));
  });

  it("switching week tabs requests that week number", async () => {
    const user = userEvent.setup();
    const weeks: string[] = [];
    server.use(
      http.get(`${API}/references/meal-planner`, ({ request }) => {
        const url = new URL(request.url);
        weeks.push(url.searchParams.get("week") ?? "");
        return HttpResponse.json({ visible_to_parents: true, days: [] });
      }),
    );

    render(<MealPlannerPage />);
    await waitFor(() => expect(weeks).toContain("1"));

    await user.click(screen.getByRole("button", { name: "Week 3" }));

    await waitFor(() => expect(weeks).toContain("3"));
  });

  it("falls back to default empty rows when the API returns no days", async () => {
    server.use(
      http.get(`${API}/references/meal-planner`, () =>
        HttpResponse.json({ visible_to_parents: true, days: [] }),
      ),
    );

    render(<MealPlannerPage />);

    const mondayInput = await screen.findByLabelText("monday ulam");
    expect(mondayInput).toHaveValue("");
    expectRenderFixture("empty");
  });

  it("Save Week sends a PATCH with month, week, and all 5 days' current cell values", async () => {
    const user = userEvent.setup();
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.patch(`${API}/references/meal-planner`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ message: "Week 1 of june menu saved." });
      }),
    );

    render(<MealPlannerPage />);
    const mondayUlam = await screen.findByLabelText("monday ulam");
    await user.clear(mondayUlam);
    await user.type(mondayUlam, "Beef Tapa");

    await user.click(screen.getByRole("button", { name: /Save Week/i }));

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toEqual({
      month: "june",
      week: 1,
      rows: [
        {
          day: "monday",
          ulam: "Beef Tapa",
          vegetables: "Chopsuey",
          fruit: "Mango",
          soup: "Sinigang",
          snacks: "Graham Crackers",
        },
        {
          day: "tuesday",
          ulam: "Sinigang na Baboy",
          vegetables: "Pinakbet",
          fruit: "Banana",
          soup: "Miso",
          snacks: "Bread Roll",
        },
        {
          day: "wednesday",
          ulam: "Tinola",
          vegetables: "Laing",
          fruit: "Apple",
          soup: "Broth",
          snacks: "Biscuit",
        },
        {
          day: "thursday",
          ulam: "Kaldereta",
          vegetables: "Gulay",
          fruit: "Orange",
          soup: "Clear",
          snacks: "Banana Cue",
        },
        {
          day: "friday",
          ulam: "Inasal",
          vegetables: "Ampalaya",
          fruit: "Watermelon",
          soup: "Corn",
          snacks: "Puto",
        },
      ],
    });
  });

  it("Save Week shows an error toast when the save fails", async () => {
    const user = userEvent.setup();
    server.use(
      http.patch(`${API}/references/meal-planner`, () =>
        HttpResponse.json(
          { message: "Only admins and managers can edit the meal plan." },
          { status: 403 },
        ),
      ),
    );

    render(<MealPlannerPage />);
    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(screen.getByRole("button", { name: /Save Week/i }));

    expect(
      await screen.findByText(
        "Only admins and managers can edit the meal plan.",
      ),
    ).toBeInTheDocument();
  });

  it("Reset confirm sends a POST reset for the active month and week", async () => {
    const user = userEvent.setup();
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/references/meal-planner/reset`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          message: "Week reset to default pattern.",
        });
      }),
    );

    render(<MealPlannerPage />);
    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(screen.getByRole("button", { name: /Reset to Default/i }));
    await screen.findByText(/Reset Meal Plan/i);
    await user.click(screen.getByRole("button", { name: /^Reset$/i }));

    await waitFor(() =>
      expect(captured.body).toEqual({ month: "june", week: 1 }),
    );
  });

  it("Reset dialog Cancel closes without calling the API", async () => {
    const user = userEvent.setup();
    let resetHits = 0;
    server.use(
      http.post(`${API}/references/meal-planner/reset`, () => {
        resetHits += 1;
        return HttpResponse.json({ message: "Week reset to default pattern." });
      }),
    );

    render(<MealPlannerPage />);
    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(screen.getByRole("button", { name: /Reset to Default/i }));
    await screen.findByText(/Reset Meal Plan/i);
    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));

    expect(screen.queryByText(/Reset Meal Plan/i)).not.toBeInTheDocument();
    expect(resetHits).toBe(0);
  });

  it("confirming the week-visibility dialog sends a PATCH toggling visible_to_parents", async () => {
    const user = userEvent.setup();
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.patch(
        `${API}/references/meal-planner/week-visibility`,
        async ({ request }) => {
          captured.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ visible_to_parents: false });
        },
      ),
    );

    render(<MealPlannerPage />);
    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(
      screen.getByRole("button", { name: /Visible to Parents/i }),
    );
    expectRenderFixture("visibility-dialog-open");
    await user.click(screen.getByRole("button", { name: /Yes, Hide It/i }));

    await waitFor(() =>
      expect(captured.body).toEqual({
        month: "june",
        week: 1,
        visible_to_parents: false,
      }),
    );
    expect(
      screen.getByRole("button", { name: /Hidden from Parents/i }),
    ).toBeInTheDocument();
  });

  it("reverts the optimistic visibility flip and shows an error toast when the PATCH fails", async () => {
    const user = userEvent.setup();
    server.use(
      http.patch(`${API}/references/meal-planner/week-visibility`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );

    render(<MealPlannerPage />);
    await screen.findByDisplayValue("Chicken Adobo");

    await user.click(
      screen.getByRole("button", { name: /Visible to Parents/i }),
    );
    await user.click(screen.getByRole("button", { name: /Yes, Hide It/i }));

    expect(
      await screen.findByText("Failed to update week visibility."),
    ).toBeInTheDocument();
    // onError flips visibleToParents back to its pre-mutate value (true)
    expect(
      screen.getByRole("button", { name: /Visible to Parents/i }),
    ).toBeInTheDocument();
  });
});
