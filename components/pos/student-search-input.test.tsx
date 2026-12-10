import { http, HttpResponse } from "msw";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { StudentSearchInput } from "./student-search-input";

import type {
  PosStudent,
  PosStudentSearchResult,
  StudentLookupResult,
} from "@/types/order";
import type { ApiError } from "@/types/auth";

const API = "http://localhost:8000";
const QR_CODE = "SB-K8mP3xNzQr4w";

const posStudent: PosStudent = {
  id: 12,
  full_name: "Jorgette Athena Selirio",
  first_name: "Jorgette",
  last_name: "Selirio",
  student_number: "2026-0012",
  grade_level: "Grade 3",
  section: "Rizal",
  has_photo: false,
  student_type: "non_subscription",
  student_type_label: "Non-Subscription",
  enrollment_status: "enrolled",
  enrollment_status_label: "Enrolled",
  points: 0,
  total_spent: "0.00",
  credit_balance: "0.00",
  wallet_balance: 250,
  subscription_daily_status: null,
  subscription_monthly_status: null,
};

/** Captures the body the component posts, and only matches the exact QR code. */
function captureLookup() {
  const captured: { body: Record<string, unknown> | null } = { body: null };
  server.use(
    http.post(`${API}/pos/students/lookup`, async ({ request }) => {
      captured.body = (await request.json()) as Record<string, unknown>;
      if (captured.body.value !== QR_CODE) {
        return HttpResponse.json(
          { message: "Student not found." } satisfies ApiError,
          { status: 404 },
        );
      }
      return HttpResponse.json({
        student: posStudent,
      } satisfies StudentLookupResult);
    }),
  );
  return captured;
}

const searchResultEnrolled: PosStudentSearchResult = {
  id: 21,
  full_name: "Liam Dominic Cruz",
  student_number: "2026-0021",
  grade_level: "Grade 4",
  section: "Mabini",
  has_photo: false,
  enrollment_status: "enrolled",
  enrollment_status_label: "Enrolled",
};

const searchResultWithdrawn: PosStudentSearchResult = {
  id: 22,
  full_name: "Nadia Reyes",
  student_number: "2026-0022",
  grade_level: "Grade 5",
  section: null,
  has_photo: false,
  enrollment_status: "withdrawn",
  enrollment_status_label: "Withdrawn",
};

/** The full record `GET /pos/students/{id}` returns for `searchResultEnrolled`. */
const enrolledFullStudent: PosStudent = {
  id: 21,
  full_name: "Liam Dominic Cruz",
  first_name: "Liam",
  last_name: "Cruz",
  student_number: "2026-0021",
  grade_level: "Grade 4",
  section: "Mabini",
  has_photo: false,
  student_type: "subscription",
  student_type_label: "Subscription",
  enrollment_status: "enrolled",
  enrollment_status_label: "Enrolled",
  points: 40,
  total_spent: "320.00",
  credit_balance: "0.00",
  wallet_balance: 500,
  subscription_daily_status: {
    meal: { used: 1, limit: 2, remaining: 1 },
    snack: { used: 0, limit: 1, remaining: 1 },
    drink: { used: 0, limit: 1, remaining: 1 },
    extra: { used: 0, limit: 0, remaining: 0 },
  },
  subscription_monthly_status: null,
};

/** Same student, but with the meal category exhausted for the day. */
const blockedFullStudent: PosStudent = {
  ...enrolledFullStudent,
  subscription_daily_status: {
    meal: { used: 2, limit: 2, remaining: 0 },
    snack: { used: 0, limit: 1, remaining: 1 },
    drink: { used: 0, limit: 1, remaining: 1 },
    extra: { used: 0, limit: 0, remaining: 0 },
  },
};

/** Serves a name search's dropdown results and never matches the QR fixture. */
function serveNameSearch(results: PosStudentSearchResult[]) {
  const requests: Record<string, unknown>[] = [];
  server.use(
    http.post(`${API}/pos/students/lookup`, async ({ request }) => {
      requests.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json({
        students: results,
      } satisfies StudentLookupResult);
    }),
  );
  return requests;
}

/**
 * Mimics a USB/Bluetooth keyboard-wedge scanner: the full code arrives as rapid
 * keydown events followed by Enter, with no key activity immediately before it.
 */
function simulateHardwareScan(code: string) {
  act(() => {
    for (const char of code) {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: char, bubbles: true }),
      );
    }
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
  });
}

function renderInput(onStudentSelected = jest.fn()) {
  render(
    <StudentSearchInput
      onStudentSelected={onStudentSelected}
      onWalkIn={jest.fn()}
      selectedStudent={null}
      isWalkIn={false}
    />,
  );
  return onStudentSelected;
}

beforeEach(() => {
  useAuthStore.setState({
    token: "test-token",
    user: {
      id: 1,
      first_name: "Ada",
      last_name: "Reyes",
      email: "ada@example.com",
      roles: ["admin"],
      branches: [],
    },
    activeBranch: null,
  });
});

describe("StudentSearchInput — hardware scanner", () => {
  it("sends the complete scanned QR code to the lookup endpoint", async () => {
    const captured = captureLookup();
    const onStudentSelected = renderInput();

    simulateHardwareScan(QR_CODE);

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toEqual({ type: "qr", value: QR_CODE });
    await waitFor(() =>
      expect(onStudentSelected).toHaveBeenCalledWith(posStudent),
    );
    expect(screen.queryByText("Student Not Found")).not.toBeInTheDocument();
  });

  it("resolves a second scan performed after the first one", async () => {
    const captured = captureLookup();
    const onStudentSelected = renderInput();

    simulateHardwareScan(QR_CODE);
    await waitFor(() => expect(captured.body).not.toBeNull());

    captured.body = null;
    simulateHardwareScan(QR_CODE);

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toEqual({ type: "qr", value: QR_CODE });
    expect(onStudentSelected).toHaveBeenCalledTimes(2);
  });

  it("does not also name-search the character the browser typed before the burst was recognised", async () => {
    const requests: Record<string, unknown>[] = [];
    server.use(
      http.post(`${API}/pos/students/lookup`, async ({ request }) => {
        requests.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          student: posStudent,
        } satisfies StudentLookupResult);
      }),
    );
    const onStudentSelected = renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);

    // The seeding character is not suppressed, so a real browser types it into
    // the focused input. jsdom does not perform that default action — fire the
    // change event so the component sees the same state production does.
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: QR_CODE[0], bubbles: true }),
      );
    });
    fireEvent.change(input, { target: { value: QR_CODE[0] } });
    act(() => {
      for (const char of QR_CODE.slice(1)) {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: char, bubbles: true }),
        );
      }
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });

    await waitFor(() =>
      expect(onStudentSelected).toHaveBeenCalledWith(posStudent),
    );
    expect(requests).toEqual([{ type: "qr", value: QR_CODE }]);
  });

  it("shows Student Not Found when the scanned barcode is not a student QR", async () => {
    captureLookup();
    renderInput();

    simulateHardwareScan("4806017370024");

    expect(await screen.findByText("Student Not Found")).toBeInTheDocument();
  });
});

describe("StudentSearchInput — scanner with no Enter terminator", () => {
  // Some hardware scanners type slower than the burst threshold and send no
  // Enter/CR suffix, so the whole code lands in the input as ordinary text and
  // only the debounce fires. It must still be looked up as a QR code, and the
  // uppercase form these scanners emit must be accepted.
  const UPPERCASE_CODE = "SB-K8MP3XNZQR4W";

  it("looks up a QR-shaped value by QR code, not by name", async () => {
    const requests: Record<string, unknown>[] = [];
    server.use(
      http.post(`${API}/pos/students/lookup`, async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        requests.push(body);
        return body.type === "qr"
          ? HttpResponse.json({
              student: posStudent,
            } satisfies StudentLookupResult)
          : HttpResponse.json({ students: [] } satisfies StudentLookupResult);
      }),
    );
    const onStudentSelected = renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);

    // One slow keystroke arms the debounce; the rest of the code arrives in the
    // input without ever being recognised as a burst, and no Enter follows.
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: UPPERCASE_CODE[0],
          bubbles: true,
        }),
      );
    });
    fireEvent.change(input, { target: { value: UPPERCASE_CODE } });

    await waitFor(() => expect(requests).toHaveLength(1), { timeout: 2000 });
    expect(requests[0]).toEqual({ type: "qr", value: UPPERCASE_CODE });
    await waitFor(() =>
      expect(onStudentSelected).toHaveBeenCalledWith(posStudent),
    );
    expect(screen.queryByText("No students found.")).not.toBeInTheDocument();
  });

  it("still name-searches a value that is not a QR code", async () => {
    const requests: Record<string, unknown>[] = [];
    server.use(
      http.post(`${API}/pos/students/lookup`, async ({ request }) => {
        requests.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          students: [],
        } satisfies StudentLookupResult);
      }),
    );
    renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);

    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "J", bubbles: true }),
      );
    });
    fireEvent.change(input, { target: { value: "Jorgette" } });

    await waitFor(() => expect(requests).toHaveLength(1), { timeout: 2000 });
    expect(requests[0]).toEqual({ type: "search", value: "Jorgette" });
  });
});

describe("StudentSearchInput — typed name search", () => {
  it("renders matching results when a typed name search returns dropdown results", async () => {
    serveNameSearch([searchResultEnrolled, searchResultWithdrawn]);
    renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);

    fireEvent.change(input, { target: { value: "Cruz" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByText("Liam Dominic Cruz")).toBeInTheDocument();
    expect(screen.getByText("Nadia Reyes")).toBeInTheDocument();
    expectRenderFixture("name-search-results");
  });

  it("fetches the full record and selects an enrolled result from the dropdown", async () => {
    serveNameSearch([searchResultEnrolled]);
    let fetchedId: number | null = null;
    server.use(
      http.get(`${API}/pos/students/:id`, ({ params }) => {
        fetchedId = Number(params.id);
        return HttpResponse.json({ student: enrolledFullStudent } satisfies {
          student: PosStudent;
        });
      }),
    );
    const onStudentSelected = renderInput();
    const input = screen.getByPlaceholderText(
      /scan qr code/i,
    ) as HTMLInputElement;

    fireEvent.change(input, { target: { value: "Cruz" } });
    fireEvent.keyDown(input, { key: "Enter" });
    const resultText = await screen.findByText("Liam Dominic Cruz");
    fireEvent.click(resultText.closest("button") as HTMLButtonElement);

    await waitFor(() => expect(fetchedId).toBe(21));
    await waitFor(() =>
      expect(onStudentSelected).toHaveBeenCalledWith(enrolledFullStudent),
    );
    expect(screen.queryByText("Liam Dominic Cruz")).not.toBeInTheDocument();
    expect(input.value).toBe("");
  });

  it("does not fetch or select a dropdown result for a student who isn't enrolled", async () => {
    serveNameSearch([searchResultWithdrawn]);
    let fetchCalled = false;
    server.use(
      http.get(`${API}/pos/students/:id`, () => {
        fetchCalled = true;
        return HttpResponse.json({ student: enrolledFullStudent } satisfies {
          student: PosStudent;
        });
      }),
    );
    const onStudentSelected = renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);

    fireEvent.change(input, { target: { value: "Nadia" } });
    fireEvent.keyDown(input, { key: "Enter" });
    const resultText = await screen.findByText("Nadia Reyes");
    const button = resultText.closest("button") as HTMLButtonElement;
    expect(button).toBeDisabled();
    expect(screen.getByText("⛔ Withdrawn")).toBeInTheDocument();

    fireEvent.click(button);

    expect(fetchCalled).toBe(false);
    expect(onStudentSelected).not.toHaveBeenCalled();
  });

  it("shows 'No students found.' when a name search returns no matches", async () => {
    serveNameSearch([]);
    renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);

    fireEvent.change(input, { target: { value: "Zzzz" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByText("No students found.")).toBeInTheDocument();
    expectRenderFixture("name-search-empty");
  });

  it("disables the input while a name-search lookup is in flight", async () => {
    server.use(
      http.post(`${API}/pos/students/lookup`, () => new Promise(() => {})),
    );
    renderInput();
    const input = screen.getByPlaceholderText(
      /scan qr code/i,
    ) as HTMLInputElement;

    fireEvent.change(input, { target: { value: "Pending" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(input).toBeDisabled());
    expect(
      document.querySelectorAll('[class*="animate-spin"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("name-search-loading");
  });

  it("shows the lookup's error message when a name search fails", async () => {
    server.use(
      http.post(`${API}/pos/students/lookup`, () =>
        HttpResponse.json({ message: "Server error." } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);

    fireEvent.change(input, { target: { value: "Boom" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByText("Server error.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Server error.");
    expectRenderFixture("name-search-error");
  });

  it("has an accessible name and links its error text via aria-describedby, matching the other reference search inputs (F-54)", async () => {
    server.use(
      http.post(`${API}/pos/students/lookup`, () =>
        HttpResponse.json({ message: "Server error." } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    renderInput();
    const input = screen.getByPlaceholderText(/scan qr code/i);
    expect(input).toHaveAccessibleName();

    fireEvent.change(input, { target: { value: "Boom" } });
    fireEvent.keyDown(input, { key: "Enter" });

    const alert = await screen.findByRole("alert");
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(alert).toHaveAttribute("id", describedBy);
  });
});

describe("StudentSearchInput — walk-in button and selection states", () => {
  it("calls onWalkIn when the walk-in customer link is clicked", () => {
    const onWalkIn = jest.fn();
    render(
      <StudentSearchInput
        onStudentSelected={jest.fn()}
        onWalkIn={onWalkIn}
        selectedStudent={null}
        isWalkIn={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Walk-in customer" }));

    expect(onWalkIn).toHaveBeenCalledTimes(1);
  });

  it("renders the walk-in card and calls onStudentSelected(null) from Switch to Student", () => {
    const onStudentSelected = jest.fn();
    render(
      <StudentSearchInput
        onStudentSelected={onStudentSelected}
        onWalkIn={jest.fn()}
        selectedStudent={null}
        isWalkIn={true}
      />,
    );

    expect(screen.getByText("Walk-in Customer")).toBeInTheDocument();
    expectRenderFixture("walk-in-card");

    fireEvent.click(screen.getByRole("button", { name: "Switch to Student" }));

    expect(onStudentSelected).toHaveBeenCalledWith(null);
  });

  it("renders the selected student's wallet, points and credit, and clears on the X button", () => {
    const onStudentSelected = jest.fn();
    render(
      <StudentSearchInput
        onStudentSelected={onStudentSelected}
        onWalkIn={jest.fn()}
        selectedStudent={enrolledFullStudent}
        isWalkIn={false}
      />,
    );

    expect(screen.getByText("Liam Dominic Cruz")).toBeInTheDocument();
    expect(screen.getByText("₱500.00")).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    expect(screen.getByText("₱0.00")).toBeInTheDocument();
    expectRenderFixture("selected-student-card");

    fireEvent.click(screen.getByLabelText("Clear student selection"));

    expect(onStudentSelected).toHaveBeenCalledWith(null);
  });

  it("shows the daily subscription limit banner when a category is exhausted", () => {
    render(
      <StudentSearchInput
        onStudentSelected={jest.fn()}
        onWalkIn={jest.fn()}
        selectedStudent={blockedFullStudent}
        isWalkIn={false}
      />,
    );

    expect(
      screen.getByText(/has reached their daily meal limit/),
    ).toBeInTheDocument();
    expectRenderFixture("selected-student-card-blocked");
  });
});

describe("StudentSearchInput — switching students via a new QR scan", () => {
  it("asks to switch before replacing an already-selected student", async () => {
    captureLookup();
    const onStudentSelected = jest.fn();
    render(
      <StudentSearchInput
        onStudentSelected={onStudentSelected}
        onWalkIn={jest.fn()}
        selectedStudent={enrolledFullStudent}
        isWalkIn={false}
      />,
    );

    simulateHardwareScan(QR_CODE);

    expect(await screen.findByText("Switch Student?")).toBeInTheDocument();
    expectRenderFixture("switch-student-dialog");
    expect(onStudentSelected).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Yes, Switch" }));

    expect(onStudentSelected).toHaveBeenCalledWith(posStudent);
    expect(screen.queryByText("Switch Student?")).not.toBeInTheDocument();
  });

  it("keeps the current student when the switch is cancelled", async () => {
    captureLookup();
    const onStudentSelected = jest.fn();
    render(
      <StudentSearchInput
        onStudentSelected={onStudentSelected}
        onWalkIn={jest.fn()}
        selectedStudent={enrolledFullStudent}
        isWalkIn={false}
      />,
    );

    simulateHardwareScan(QR_CODE);
    await screen.findByText("Switch Student?");

    fireEvent.click(screen.getByRole("button", { name: "No, Keep Current" }));

    expect(screen.queryByText("Switch Student?")).not.toBeInTheDocument();
    expect(onStudentSelected).not.toHaveBeenCalled();
  });
});
