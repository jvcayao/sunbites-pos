import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";

import { CreditHistoryPanel } from "./credit-history-panel";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

function serveHistory(
  build: (type: string | null, page: number) => {
    data: unknown[];
    meta: { current_page: number; last_page: number; per_page: number; total: number };
  },
) {
  server.use(
    http.get(
      `${API}/reports/credits/outstanding/:studentId/history`,
      ({ request }) => {
        const url = new URL(request.url);
        const type = url.searchParams.get("type");
        const page = Number(url.searchParams.get("page") ?? "1");
        return HttpResponse.json(build(type, page));
      },
    ),
  );
}

describe("CreditHistoryPanel", () => {
  it("renders charged rows on the left and settled/waived rows on the right", async () => {
    serveHistory((type) => ({
      data:
        type === "paid"
          ? [
              {
                id: 1,
                date: "2026-07-20T00:00:00+08:00",
                type: "settled",
                type_label: "Settled",
                amount: 150,
                payment_method: "cash",
                payment_method_label: "Cash",
                description: null,
                performed_by: "Maris Cayao",
              },
              {
                id: 2,
                date: "2026-07-21T00:00:00+08:00",
                type: "waived",
                type_label: "Waived",
                amount: 25,
                payment_method: null,
                payment_method_label: null,
                description: null,
                performed_by: "Gang Cayao",
              },
            ]
          : [
              {
                id: 3,
                date: "2026-07-18T00:00:00+08:00",
                type: "charged",
                type_label: "Charged",
                amount: 120,
                payment_method: null,
                payment_method_label: null,
                description: "Pancit gisado",
                performed_by: null,
              },
            ],
      meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
    }));

    render(<CreditHistoryPanel studentId={1} />);

    const chargedTable = await screen.findByRole("table", {
      name: "Credit history",
    });
    expect(
      screen.getByRole("table", { name: "Paid history" }),
    ).toBeInTheDocument();

    expect(chargedTable).toHaveTextContent("Pancit gisado");
    expect(chargedTable).toHaveTextContent("₱120.00");

    const paidTable = screen.getByRole("table", { name: "Paid history" });
    expect(paidTable).toHaveTextContent("Cash");
    expect(paidTable).toHaveTextContent("Maris Cayao");
    expect(paidTable).toHaveTextContent("Waived");
    expect(paidTable).toHaveTextContent("Gang Cayao");
  });

  it("shows the per-side empty-state text when a mocked response has no rows", async () => {
    serveHistory(() => ({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
    }));

    render(<CreditHistoryPanel studentId={1} />);

    expect(
      await screen.findByText("No credit history found."),
    ).toBeInTheDocument();
    expect(screen.getByText("No paid history found.")).toBeInTheDocument();
  });

  it("'Load more' fetches and appends the next page for the charged section", async () => {
    const user = userEvent.setup();
    serveHistory((type, page) => {
      if (type === "paid") {
        return {
          data: [],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
        };
      }
      if (page === 2) {
        return {
          data: [
            {
              id: 2,
              date: "2026-07-17T00:00:00+08:00",
              type: "charged",
              type_label: "Charged",
              amount: 80,
              payment_method: null,
              payment_method_label: null,
              description: "Second page item",
              performed_by: null,
            },
          ],
          meta: { current_page: 2, last_page: 2, per_page: 1, total: 2 },
        };
      }
      return {
        data: [
          {
            id: 1,
            date: "2026-07-18T00:00:00+08:00",
            type: "charged",
            type_label: "Charged",
            amount: 120,
            payment_method: null,
            payment_method_label: null,
            description: "First page item",
            performed_by: null,
          },
        ],
        meta: { current_page: 1, last_page: 2, per_page: 1, total: 2 },
      };
    });

    render(<CreditHistoryPanel studentId={1} />);

    await screen.findByText("First page item");
    await user.click(
      screen.getByRole("button", { name: /load more/i }),
    );

    expect(await screen.findByText("Second page item")).toBeInTheDocument();
    expect(screen.getByText("First page item")).toBeInTheDocument();
  });

  it("unmounting the panel (row collapsed) does not warn about updating state after unmount", async () => {
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let resolveRequest: (() => void) | undefined;
    server.use(
      http.get(
        `${API}/reports/credits/outstanding/:studentId/history`,
        async () => {
          await new Promise<void>((resolve) => {
            resolveRequest = resolve;
          });
          return HttpResponse.json({
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
          });
        },
      ),
    );

    const { unmount } = render(<CreditHistoryPanel studentId={1} />);
    unmount();
    resolveRequest?.();

    // Give the in-flight request's resolution a tick to reach any (absent)
    // setState-after-unmount path.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringContaining("a test was not wrapped in act"),
    );
    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringContaining("Can't perform a React state update"),
    );
    consoleError.mockRestore();
  });
});
