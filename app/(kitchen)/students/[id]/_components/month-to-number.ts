const MONTH_TO_NUMBER: Record<string, number> = {
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  january: 1,
  february: 2,
  march: 3,
};

export function monthToNumber(month: string): number {
  return MONTH_TO_NUMBER[month] ?? 1;
}
