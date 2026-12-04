// NOTE (F-38): getPresetDates's "week" branch has a genuine Monday-math bug
// (`today.getDate() - today.getDay() + 1` is wrong on Sundays), unlike the 4
// other getDateRange copies merged into the canonical `@/lib/format`. Left
// exactly as-is per F-38's decision — do not fix or merge this with
// `getDateRange` without resolving F-38 first.

export type DatePreset = "today" | "week" | "month" | "custom";

export function getPresetDates(preset: DatePreset): {
  from: string;
  to: string;
} {
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (preset === "today") {
    const t = fmt(today);
    return { from: t, to: t };
  }
  if (preset === "week") {
    const monday = new Date(today);
    monday.setDate(today.getDate() - today.getDay() + 1);
    return { from: fmt(monday), to: fmt(today) };
  }
  if (preset === "month") {
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: fmt(first), to: fmt(today) };
  }
  return { from: "", to: "" };
}
