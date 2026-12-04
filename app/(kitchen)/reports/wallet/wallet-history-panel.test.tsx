import { http, HttpResponse } from "msw";

import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { WalletHistoryItem, PaginatedMeta } from "@/lib/api/reports";

import { WalletHistoryPanel } from "./wallet-history-panel";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";
const STUDENT_ID = 177;

type SectionType = "purchases" | "topups";

/**
 * Serves `${API}/reports/wallet/:studentId/history`, branching per `type`
 * query param so Purchases and Top-ups can be tested independently; a
 * section with no handler for its type gets an empty, single-page response.
 */
function serveHistory(
  handlers: Partial<
    Record<SectionType, (url: URL) => ReturnType<typeof HttpResponse.json>>
  >,
) {
  server.use(
    http.get(`${API}/reports/wallet/:studentId/history`, ({ request }) => {
      const url = new URL(request.url);
      const type = url.searchParams.get("type") as SectionType;
      const handler = handlers[type];
      if (handler) return handler(url);
      return HttpResponse.json({
        data: [],
        meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
      });
    }),
  );
}

function page(
  data: WalletHistoryItem[],
  meta: Partial<PaginatedMeta> = {},
): ReturnType<typeof HttpResponse.json> {
  return HttpResponse.json({
    data,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: data.length,
      ...meta,
    } satisfies PaginatedMeta,
  });
}

describe("WalletHistoryPanel", () => {
  beforeEach(() => {
    serveHistory({});
  });

  it("renders a Purchases section and a Top-Ups section, independently labeled", async () => {
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);
    expect(await screen.findByText("No purchases found.")).toBeInTheDocument();
    expect(screen.getByText("No top-ups found.")).toBeInTheDocument();
    expect(screen.getByText("🛒 Purchases")).toBeInTheDocument();
    expect(screen.getByText("💳 Top-Ups")).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  // --- States, per section, independent ---------------------------------

  it("shows a skeleton for Purchases while Top-ups has already loaded its empty state", async () => {
    serveHistory({
      purchases: () => new Promise(() => {}) as never,
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    expect(await screen.findByText("No top-ups found.")).toBeInTheDocument();
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state for Purchases when there are no rows and no next page", async () => {
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);
    expect(await screen.findByText("No purchases found.")).toBeInTheDocument();
  });

  it("shows the empty state for Top-ups when there are no rows and no next page", async () => {
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);
    expect(await screen.findByText("No top-ups found.")).toBeInTheDocument();
  });

  it("shows Purchases' own error text when its request fails, without affecting Top-ups", async () => {
    serveHistory({
      purchases: () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    expect(
      await screen.findByText("Failed to load. Please try again."),
    ).toBeInTheDocument();
    expect(screen.getByText("No top-ups found.")).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("shows Top-ups' own error text when its request fails, without affecting Purchases", async () => {
    serveHistory({
      purchases: () => page([]),
      topups: () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    expect(
      await screen.findByText("Failed to load. Please try again."),
    ).toBeInTheDocument();
    expect(screen.getByText("No purchases found.")).toBeInTheDocument();
  });

  it("renders loaded Purchases rows: date, item description and amount, with no sign", async () => {
    serveHistory({
      purchases: () =>
        page([
          {
            id: 1,
            date: "2026-07-22T00:00:00+08:00",
            description: "Rice Meal",
            amount: 85,
          },
        ]),
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    const table = await screen.findByRole("table", {
      name: "Purchase history",
    });
    expect(table).toBeInTheDocument();
    expect(screen.getByText("Rice Meal")).toBeInTheDocument();
    expect(screen.getByText("₱85.00")).toBeInTheDocument();
  });

  it("renders a purchase row with an empty description as —", async () => {
    serveHistory({
      purchases: () =>
        page([
          {
            id: 1,
            date: "2026-07-22T00:00:00+08:00",
            description: "",
            amount: 85,
          },
        ]),
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    await screen.findByRole("table", { name: "Purchase history" });
    expect(screen.getByText("—", { selector: "td" })).toBeInTheDocument();
  });

  it("renders loaded Top-ups rows: date, added_by and the amount prefixed with +", async () => {
    serveHistory({
      purchases: () => page([]),
      topups: () =>
        page([
          {
            id: 1,
            date: "2026-07-20T00:00:00+08:00",
            description: "",
            amount: 300,
            added_by: "Maris Cayao",
          },
        ]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    const table = await screen.findByRole("table", { name: "Top-up history" });
    expect(table).toBeInTheDocument();
    expect(screen.getByText("Maris Cayao")).toBeInTheDocument();
    expect(screen.getByText("+₱300.00")).toBeInTheDocument();
  });

  it("renders a top-up row with no added_by as —", async () => {
    serveHistory({
      purchases: () => page([]),
      topups: () =>
        page([
          {
            id: 1,
            date: "2026-07-20T00:00:00+08:00",
            description: "",
            amount: 300,
          },
        ]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    await screen.findByRole("table", { name: "Top-up history" });
    expect(screen.getByText("—", { selector: "td" })).toBeInTheDocument();
  });

  it("renders both sections loaded together", async () => {
    serveHistory({
      purchases: () =>
        page([
          {
            id: 1,
            date: "2026-07-22T00:00:00+08:00",
            description: "Rice Meal",
            amount: 85,
          },
        ]),
      topups: () =>
        page([
          {
            id: 1,
            date: "2026-07-20T00:00:00+08:00",
            description: "",
            amount: 300,
            added_by: "Maris Cayao",
          },
        ]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    await screen.findByRole("table", { name: "Purchase history" });
    await screen.findByRole("table", { name: "Top-up history" });
    expectRenderFixture("loaded");
  });

  // --- Debounced search, independent per section -------------------------

  it("debounces the Purchases search box and sends it as the search param", async () => {
    const urls: URL[] = [];
    serveHistory({
      purchases: (url) => {
        urls.push(url);
        return page([]);
      },
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);
    await screen.findByText("No purchases found.");

    fireEvent.change(screen.getByPlaceholderText("Search items..."), {
      target: { value: "rice" },
    });

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("search")).toBe("rice"),
    );
    // Debounced: a request without the term should have already happened.
    expect(urls.some((u) => !u.searchParams.get("search"))).toBe(true);
  });

  it("debounces the Top-ups search box, independently of Purchases' search", async () => {
    const purchaseUrls: URL[] = [];
    const topupUrls: URL[] = [];
    serveHistory({
      purchases: (url) => {
        purchaseUrls.push(url);
        return page([]);
      },
      topups: (url) => {
        topupUrls.push(url);
        return page([]);
      },
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);
    await screen.findByText("No top-ups found.");

    fireEvent.change(screen.getByPlaceholderText("Search staff..."), {
      target: { value: "Maris" },
    });

    await waitFor(() =>
      expect(topupUrls.at(-1)?.searchParams.get("search")).toBe("Maris"),
    );
    expect(purchaseUrls.every((u) => !u.searchParams.get("search"))).toBe(true);
  });

  it("omits the search param entirely when the search box is cleared", async () => {
    const urls: URL[] = [];
    serveHistory({
      purchases: (url) => {
        urls.push(url);
        return page([]);
      },
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);
    await screen.findByText("No purchases found.");

    fireEvent.change(screen.getByPlaceholderText("Search items..."), {
      target: { value: "rice" },
    });
    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("search")).toBe("rice"),
    );

    fireEvent.change(screen.getByPlaceholderText("Search items..."), {
      target: { value: "" },
    });
    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.has("search")).toBe(false),
    );
  });

  // --- Pagination ("Load more"), independent per section -----------------

  it("shows Load more with the remaining count for Purchases, and fetches the next page", async () => {
    const urls: URL[] = [];
    serveHistory({
      purchases: (url) => {
        urls.push(url);
        const p = url.searchParams.get("page") ?? "1";
        if (p === "1") {
          return page(
            [
              {
                id: 1,
                date: "2026-07-22T00:00:00+08:00",
                description: "Rice Meal",
                amount: 85,
              },
            ],
            { current_page: 1, last_page: 2, per_page: 1, total: 2 },
          );
        }
        return page(
          [
            {
              id: 2,
              date: "2026-07-21T00:00:00+08:00",
              description: "Juice",
              amount: 35,
            },
          ],
          { current_page: 2, last_page: 2, per_page: 1, total: 2 },
        );
      },
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    const loadMore = await screen.findByRole("button", {
      name: "Load more (1 remaining)",
    });

    fireEvent.click(loadMore);

    await waitFor(() => expect(screen.getByText("Juice")).toBeInTheDocument());
    expect(urls.at(-1)?.searchParams.get("page")).toBe("2");
    expect(
      screen.queryByRole("button", { name: /load more/i }),
    ).not.toBeInTheDocument();
  });

  it("shows Load more for Top-ups independently of Purchases' pagination state", async () => {
    serveHistory({
      purchases: () => page([]),
      topups: (url) => {
        const p = url.searchParams.get("page") ?? "1";
        if (p === "1") {
          return page(
            [
              {
                id: 1,
                date: "2026-07-20T00:00:00+08:00",
                description: "",
                amount: 300,
                added_by: "Maris Cayao",
              },
            ],
            { current_page: 1, last_page: 2, per_page: 1, total: 2 },
          );
        }
        return page(
          [
            {
              id: 2,
              date: "2026-07-18T00:00:00+08:00",
              description: "",
              amount: 200,
              added_by: "Gang Cayao",
            },
          ],
          { current_page: 2, last_page: 2, per_page: 1, total: 2 },
        );
      },
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    expect(
      await screen.findByRole("button", { name: "Load more (1 remaining)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("No purchases found.")).toBeInTheDocument();
  });

  it("disables Load more and shows Loading… while fetching the next page", async () => {
    let resolveSecondPage: (() => void) | undefined;
    serveHistory({
      purchases: (url) => {
        const p = url.searchParams.get("page") ?? "1";
        if (p === "1") {
          return page(
            [
              {
                id: 1,
                date: "2026-07-22T00:00:00+08:00",
                description: "Rice Meal",
                amount: 85,
              },
            ],
            { current_page: 1, last_page: 2, per_page: 1, total: 2 },
          );
        }
        return new Promise((resolve) => {
          resolveSecondPage = () =>
            resolve(
              page(
                [
                  {
                    id: 2,
                    date: "2026-07-21T00:00:00+08:00",
                    description: "Juice",
                    amount: 35,
                  },
                ],
                { current_page: 2, last_page: 2, per_page: 1, total: 2 },
              ),
            );
        }) as never;
      },
      topups: () => page([]),
    });
    render(<WalletHistoryPanel studentId={STUDENT_ID} />);

    const loadMore = await screen.findByRole("button", {
      name: "Load more (1 remaining)",
    });
    fireEvent.click(loadMore);

    const loadingButton = await screen.findByRole("button", {
      name: "Loading...",
    });
    expect(loadingButton).toBeDisabled();

    resolveSecondPage?.();
    await waitFor(() => expect(screen.getByText("Juice")).toBeInTheDocument());
  });
});
