import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";
import { studentFixture } from "@/__tests__/mocks/handlers";
import { useAuthStore, type AuthState } from "@/lib/store/auth";
import { StudentDetailScreen } from "./[id]/_components/student-detail-screen";
import { StudentsScreen } from "./_components/students-screen";

import type { PaginatedStudents } from "@/types/student";

// FB-03: the detail screen's top-up modal must also invalidate the student
// list, same as the list screen's own top-up modal already does, so a top-up
// made from the detail page doesn't leave a stale balance on the list.

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  usePathname: () => "/students",
  useParams: () => ({ id: "1" }),
}));

// radix/base-ui portals don't work in jsdom; forward the aria-label from
// whichever child (SelectTrigger) declares one onto a plain native <select>
// (same stand-in as student-list.test.tsx).
jest.mock("@/components/ui/select", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require("react");

  return {
    Select: ({
      value,
      onValueChange,
      children,
    }: {
      value: string;
      onValueChange: (v: string) => void;
      children: React.ReactNode;
    }) => {
      const kids = Array.isArray(children) ? children : [children];
      const trigger = kids.find(
        (c: unknown) =>
          React.isValidElement(c) &&
          (c as React.ReactElement<{ "aria-label"?: string }>).props[
            "aria-label"
          ],
      ) as React.ReactElement<{ "aria-label"?: string }> | undefined;
      const content = kids.find((c) => c !== trigger) as
        React.ReactElement<{ children: React.ReactNode }> | undefined;
      return (
        <select
          aria-label={trigger?.props["aria-label"]}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
        >
          {content?.props.children}
        </select>
      );
    },
    SelectTrigger: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectValue: () => null,
    SelectContent: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children: React.ReactNode;
    }) => <option value={value}>{children}</option>,
  };
});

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

function setRoles(roles: string[]) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: {
        id: 1,
        first_name: "Admin",
        last_name: "User",
        email: "admin@test.com",
        roles,
        branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
      },
      activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
      token: "test-token",
    } as AuthState),
  );
}

function emptyList(): PaginatedStudents {
  return {
    data: [],
    links: { first: null, last: null, prev: null, next: null },
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 8,
      total: 0,
      from: null,
      to: null,
    },
  };
}

beforeEach(() => setRoles(["admin"]));

describe("top-up from the detail screen refreshes the student list (FB-03)", () => {
  it("re-fetches the list and shows the new balance after a detail-page top-up", async () => {
    // The real server state: wallet_balance starts at 100 and becomes 150 once the
    // top-up endpoint is hit, mirroring what actually changes in the backend.
    let serverBalance = 100;
    let studentsRequests = 0;
    server.use(
      http.get(`${API}/students`, ({ request }) => {
        const url = new URL(request.url);
        const type = url.searchParams.get("type");
        if (type === "subscription") {
          studentsRequests += 1;
          const list: PaginatedStudents = {
            data: [{ ...studentFixture, wallet_balance: serverBalance }],
            links: { first: null, last: null, prev: null, next: null },
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 8,
              total: 1,
              from: 1,
              to: 1,
            },
          };
          return HttpResponse.json(list);
        }
        return HttpResponse.json(emptyList());
      }),
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, wallet_balance: serverBalance },
          activity_logs: [],
        }),
      ),
      http.post(`${API}/students/:id/wallet/top-up`, () => {
        serverBalance = 150;
        return HttpResponse.json({
          message: "Wallet topped up successfully.",
          new_balance: serverBalance,
        });
      }),
    );

    // Matches the real app's QueryClientProvider default (app/providers.tsx) so this
    // test actually exercises the staleTime window FB-03's fix depends on.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 60_000, retry: false } },
    });

    const list = render(
      <QueryClientProvider client={queryClient}>
        <StudentsScreen />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/₱100\.00/)).toBeInTheDocument();
    expect(studentsRequests).toBe(1);
    list.unmount();

    const user = userEvent.setup();
    const detail = render(
      <QueryClientProvider client={queryClient}>
        <StudentDetailScreen rawId="1" />
      </QueryClientProvider>,
    );
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /\+ top up/i }));
    const dialog = await screen.findByRole("dialog");
    const amountInput = within(dialog).getByLabelText(/amount/i);
    await user.type(amountInput, "50");
    await user.click(
      within(dialog).getByRole("button", { name: /top up wallet/i }),
    );
    await within(dialog).findByText(/new balance: ₱150\.00/i);
    detail.unmount();

    render(
      <QueryClientProvider client={queryClient}>
        <StudentsScreen />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(studentsRequests).toBe(2));
    expect(await screen.findByText(/₱150\.00/)).toBeInTheDocument();
  });
});
