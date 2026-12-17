import React, { useState } from "react";

import userEvent from "@testing-library/user-event";

import { render, screen, within } from "@/__tests__/test-utils";

import { AnalyticsFilterBar } from "./analytics-filter-bar";

import type { AnalyticsParams } from "@/types/analytics";

jest.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select value={value} onChange={(e) => onValueChange(e.target.value)}>
      {children}
    </select>
  ),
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
}));

/** Mirrors this component's own currentSchoolYear() so the expectations track
 *  whatever clock is active (real wall clock in a plain run, the pinned
 *  clock under RENDER_FIXTURES/TEST_CLOCK) instead of baking in one or the
 *  other. */
function currentSchoolYear(): number {
  const now = new Date();
  return now.getMonth() + 1 >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

const sy = currentSchoolYear();

const thisSchoolYear: AnalyticsParams = {
  from_month: "june",
  from_year: sy,
  to_month: "march",
  to_year: sy + 1,
};

/** Mirrors how app/(kitchen)/reports/analytics/page.tsx holds and updates params. */
function Harness({ initial }: { initial: AnalyticsParams }) {
  const [params, setParams] = useState<AnalyticsParams>(initial);
  return <AnalyticsFilterBar params={params} onChange={setParams} />;
}

function isActive(button: HTMLElement): boolean {
  return button.className.includes("bg-primary");
}

describe("AnalyticsFilterBar", () => {
  // --- Active preset highlighting --------------------------------------

  it("highlights 'This School Year' as active when params match its default", () => {
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={jest.fn()} />);

    expect(
      isActive(screen.getByRole("button", { name: "This School Year" })),
    ).toBe(true);
    expect(
      isActive(screen.getByRole("button", { name: "Last School Year" })),
    ).toBe(false);
    expect(isActive(screen.getByRole("button", { name: "First Half" }))).toBe(
      false,
    );
    expect(isActive(screen.getByRole("button", { name: "Second Half" }))).toBe(
      false,
    );
  });

  it("highlights no preset when params don't match any preset", () => {
    render(
      <AnalyticsFilterBar
        params={{
          from_month: "july",
          from_year: 2025,
          to_month: "december",
          to_year: 2025,
        }}
        onChange={jest.fn()}
      />,
    );

    for (const label of [
      "This School Year",
      "Last School Year",
      "First Half",
      "Second Half",
    ]) {
      expect(isActive(screen.getByRole("button", { name: label }))).toBe(false);
    }
  });

  it("clears the active-preset highlight after a custom month is picked", async () => {
    render(<Harness initial={thisSchoolYear} />);
    expect(
      isActive(screen.getByRole("button", { name: "This School Year" })),
    ).toBe(true);

    const fromMonthSelect = screen.getByDisplayValue("June");
    await userEvent.selectOptions(fromMonthSelect, "july");

    expect(
      isActive(screen.getByRole("button", { name: "This School Year" })),
    ).toBe(false);
  });

  // --- Preset values ------------------------------------------------------

  it.each<[string, AnalyticsParams]>([
    [
      "This School Year",
      { from_month: "june", from_year: sy, to_month: "march", to_year: sy + 1 },
    ],
    [
      "Last School Year",
      {
        from_month: "june",
        from_year: sy - 1,
        to_month: "march",
        to_year: sy,
      },
    ],
    [
      "First Half",
      {
        from_month: "june",
        from_year: sy,
        to_month: "october",
        to_year: sy,
      },
    ],
    [
      "Second Half",
      {
        from_month: "november",
        from_year: sy,
        to_month: "march",
        to_year: sy + 1,
      },
    ],
  ])("clicking %s sets the expected params", async (label, expected) => {
    const onChange = jest.fn();
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={onChange} />);

    await userEvent.click(screen.getByRole("button", { name: label }));

    expect(onChange).toHaveBeenCalledWith(expected);
  });

  // --- Custom selects -------------------------------------------------------

  it("updates from_month via the native-select shim", async () => {
    const onChange = jest.fn();
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={onChange} />);

    await userEvent.selectOptions(screen.getByDisplayValue("June"), "august");

    expect(onChange).toHaveBeenCalledWith({
      ...thisSchoolYear,
      from_month: "august",
    });
  });

  it("updates from_year as a number via the native-select shim", async () => {
    const onChange = jest.fn();
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={onChange} />);

    await userEvent.selectOptions(
      screen.getByDisplayValue(String(sy)),
      String(sy - 2),
    );

    expect(onChange).toHaveBeenCalledWith({
      ...thisSchoolYear,
      from_year: sy - 2,
    });
  });

  it("updates to_month via the native-select shim", async () => {
    const onChange = jest.fn();
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={onChange} />);

    await userEvent.selectOptions(screen.getByDisplayValue("March"), "january");

    expect(onChange).toHaveBeenCalledWith({
      ...thisSchoolYear,
      to_month: "january",
    });
  });

  it("updates to_year as a number via the native-select shim", async () => {
    const onChange = jest.fn();
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={onChange} />);

    await userEvent.selectOptions(
      screen.getByDisplayValue(String(sy + 1)),
      String(sy - 1),
    );

    expect(onChange).toHaveBeenCalledWith({
      ...thisSchoolYear,
      to_year: sy - 1,
    });
  });

  // --- Year dropdown options ------------------------------------------------

  it("lists the last 4 school years as from_year options", () => {
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={jest.fn()} />);

    const fromYearSelect = screen.getByDisplayValue(String(sy));
    const options = within(fromYearSelect)
      .getAllByRole("option")
      .map((o) => o.textContent);

    expect(options).toEqual([sy, sy - 1, sy - 2, sy - 3].map((y) => String(y)));
  });

  it("lists the last 4 school years, each plus one, as to_year options", () => {
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={jest.fn()} />);

    const toYearSelect = screen.getByDisplayValue(String(sy + 1));
    const options = within(toYearSelect)
      .getAllByRole("option")
      .map((o) => o.textContent);

    expect(options).toEqual([sy + 1, sy, sy - 1, sy - 2].map((y) => String(y)));
  });

  it("lists all 10 school months, in school-year order, for the month selects", () => {
    render(<AnalyticsFilterBar params={thisSchoolYear} onChange={jest.fn()} />);

    const fromMonthSelect = screen.getByDisplayValue("June");
    const options = within(fromMonthSelect)
      .getAllByRole("option")
      .map((o) => o.textContent);

    expect(options).toEqual([
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
      "January",
      "February",
      "March",
    ]);
  });
});
